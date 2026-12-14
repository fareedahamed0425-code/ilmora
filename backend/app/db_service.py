import time
from typing import Any, Optional
from supabase import Client, create_client
from .config import MAX_AVATAR_BYTES, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_URL

USERS_TABLE = "users"
EXAMS_TABLE = "exams"
DAILY_SCHEDULES_TABLE = "daily_schedules"
MOOD_LOGS_TABLE = "mood_logs"
PROFILE_IMAGES_BUCKET = "profile_images"

ALLOWED_IMAGE_TYPES = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
}

_supabase_client: Optional[Client] = None


def get_supabase() -> Client:
    global _supabase_client
    if _supabase_client is None:
        if not SUPABASE_URL or not SUPABASE_SERVICE_ROLE_KEY:
            raise RuntimeError("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set on the backend")
        _supabase_client = create_client(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)
    return _supabase_client


def _is_valid_image_bytes(content_type: str, data: bytes) -> bool:
    if content_type == "image/jpeg":
        return data.startswith(b"\xff\xd8\xff")
    if content_type == "image/png":
        return data.startswith(b"\x89PNG\r\n\x1a\n")
    if content_type == "image/webp":
        return len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP"
    return False


def get_user_profile(uid: str) -> Optional[dict[str, Any]]:
    sb = get_supabase()

    user_resp = sb.table(USERS_TABLE).select("*").eq("id", uid).maybe_single().execute()
    user_data = user_resp.data
    if not user_data:
        return None

    exams_resp = sb.table(EXAMS_TABLE).select("id, subject, date").eq("user_id", uid).execute()
    schedule_resp = (
        sb.table(DAILY_SCHEDULES_TABLE)
        .select("id, day, time, title, type, completed")
        .eq("user_id", uid)
        .execute()
    )
    mood_resp = sb.table(MOOD_LOGS_TABLE).select("date, mood").eq("user_id", uid).execute()

    return {
        **user_data,
        "exams": exams_resp.data or [],
        "dailySchedule": schedule_resp.data or [],
        "moodLogs": mood_resp.data or [],
    }


def save_user_profile(uid: str, profile: dict[str, Any]) -> None:
    sb = get_supabase()

    exams = profile.get("exams") or []
    daily_schedule = profile.get("dailySchedule") or []
    mood_logs = profile.get("moodLogs") or []

    base_profile = {
        k: v
        for k, v in profile.items()
        if k not in ("exams", "dailySchedule", "moodLogs") and v is not None
    }
    # Enforce server-verified UID so a client cannot overwrite another user's row
    base_profile["id"] = uid

    sb.table(USERS_TABLE).upsert(base_profile, on_conflict="id").execute()

    # Sync exams non-destructively: upsert current items, then remove deleted IDs
    if exams:
        sb.table(EXAMS_TABLE).upsert(
            [{**e, "user_id": uid} for e in exams], on_conflict="id"
        ).execute()
    existing_exams = sb.table(EXAMS_TABLE).select("id").eq("user_id", uid).execute().data or []
    incoming_exam_ids = {e.get("id") for e in exams if e.get("id")}
    removed_exam_ids = [row["id"] for row in existing_exams if row["id"] not in incoming_exam_ids]
    if removed_exam_ids:
        sb.table(EXAMS_TABLE).delete().eq("user_id", uid).in_("id", removed_exam_ids).execute()

    # Sync daily schedules non-destructively
    if daily_schedule:
        sb.table(DAILY_SCHEDULES_TABLE).upsert(
            [{**s, "user_id": uid} for s in daily_schedule], on_conflict="id"
        ).execute()
    existing_sched = (
        sb.table(DAILY_SCHEDULES_TABLE).select("id").eq("user_id", uid).execute().data or []
    )
    incoming_sched_ids = {s.get("id") for s in daily_schedule if s.get("id")}
    removed_sched_ids = [row["id"] for row in existing_sched if row["id"] not in incoming_sched_ids]
    if removed_sched_ids:
        sb.table(DAILY_SCHEDULES_TABLE).delete().eq("user_id", uid).in_(
            "id", removed_sched_ids
        ).execute()

    # Append only new mood logs (avoid wiping existing mood history)
    if mood_logs:
        existing_moods = (
            sb.table(MOOD_LOGS_TABLE).select("date, mood").eq("user_id", uid).execute().data or []
        )
        existing_pairs = {(m.get("date"), m.get("mood")) for m in existing_moods}
        new_moods = [
            {**m, "user_id": uid}
            for m in mood_logs
            if (m.get("date"), m.get("mood")) not in existing_pairs
        ]
        if new_moods:
            sb.table(MOOD_LOGS_TABLE).insert(new_moods).execute()


def upload_profile_image(uid: str, content_type: str, data: bytes) -> str:
    if content_type not in ALLOWED_IMAGE_TYPES:
        raise ValueError("Unsupported image type. Allowed: JPEG, PNG, WEBP.")
    if len(data) == 0 or len(data) > MAX_AVATAR_BYTES:
        raise ValueError("Image size must be between 1 byte and 5 MB.")
    if not _is_valid_image_bytes(content_type, data):
        raise ValueError("File contents do not match declared image MIME type.")

    ext = ALLOWED_IMAGE_TYPES[content_type]
    file_path = f"{uid}/{int(time.time() * 1000)}.{ext}"

    sb = get_supabase()
    sb.storage.from_(PROFILE_IMAGES_BUCKET).upload(
        path=file_path,
        file=data,
        file_options={"content-type": content_type, "cache-control": "3600", "upsert": "false"},
    )
    return sb.storage.from_(PROFILE_IMAGES_BUCKET).get_public_url(file_path)
