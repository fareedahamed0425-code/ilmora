import json
from typing import Any, Optional
from fastapi import Depends, FastAPI, File, HTTPException, Request, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from . import ai_service, crypto_service, db_service
from .auth import get_current_uid
from .config import CORS_ORIGINS

app = FastAPI(title="ILMORA Backend API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-E2EE-Session"],
    expose_headers=["X-E2EE-Encrypted"],
)

E2EE_PROTECTED_PREFIXES = ("/api/profile", "/api/ai/")


@app.middleware("http")
async def e2ee_and_security_middleware(request: Request, call_next):
    path = request.url.path
    is_e2ee_route = (
        request.method != "OPTIONS"
        and path != "/api/profile/avatar"
        and (path == "/api/profile" or path.startswith("/api/ai/"))
    )

    session = None
    if is_e2ee_route:
        session_id = request.headers.get("X-E2EE-Session")
        if not session_id:
            return JSONResponse(
                status_code=428,
                content={"detail": "X-E2EE-Session header required"},
            )
        try:
            uid = await get_current_uid(request.headers.get("Authorization"))
            session = crypto_service.get_session(session_id, uid)
        except HTTPException as exc:
            return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})
        except (KeyError, PermissionError) as exc:
            return JSONResponse(status_code=428, content={"detail": str(exc)})

        if request.method in ("POST", "PUT", "PATCH"):
            raw_body = await request.body()
            if raw_body:
                try:
                    envelope = json.loads(raw_body.decode("utf-8"))
                    decrypted = crypto_service.decrypt_payload(
                        session,
                        envelope["iv"],
                        envelope["ciphertext"],
                        request.method,
                        path,
                    )
                    request._body = json.dumps(decrypted).encode("utf-8")
                except Exception as exc:
                    return JSONResponse(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        content={"detail": f"Invalid encrypted payload: {exc}"},
                    )

    response = await call_next(request)

    if (
        session is not None
        and response.status_code < 400
        and response.headers.get("content-type", "").startswith("application/json")
    ):
        body_bytes = b""
        async for chunk in response.body_iterator:
            body_bytes += chunk
        data = json.loads(body_bytes.decode("utf-8"))
        encrypted = crypto_service.encrypt_payload(session, data, request.method, path)
        response = JSONResponse(
            content=encrypted,
            status_code=response.status_code,
            headers={"X-E2EE-Encrypted": "1"},
        )

    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    return response


class HandshakeRequest(BaseModel):
    clientPublicKey: str = Field(..., min_length=32, max_length=1024)


class TutorRequest(BaseModel):
    userMessage: str = Field(..., min_length=1, max_length=10000)
    history: list[dict[str, Any]] = Field(default_factory=list)
    userProfile: Optional[dict[str, Any]] = None


class SimplifyNotesRequest(BaseModel):
    notes: str = Field(..., min_length=1, max_length=50000)


class StudyPlanRequest(BaseModel):
    subjects: str = Field(..., min_length=1, max_length=2000)
    availability: str = Field(..., min_length=1, max_length=1000)
    preferences: Optional[str] = Field(default="", max_length=2000)
    userProfile: Optional[dict[str, Any]] = None


@app.get("/api/health")
async def health_check():
    return {"status": "ok"}


@app.post("/api/crypto/handshake")
async def crypto_handshake(payload: HandshakeRequest, uid: str = Depends(get_current_uid)):
    try:
        return crypto_service.create_e2ee_session(uid, payload.clientPublicKey)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@app.get("/api/profile")
async def get_profile(uid: str = Depends(get_current_uid)):
    try:
        profile = db_service.get_user_profile(uid)
        return {"profile": profile}
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(exc)) from exc


@app.put("/api/profile")
async def save_profile(profile: dict[str, Any], uid: str = Depends(get_current_uid)):
    try:
        db_service.save_user_profile(uid, profile)
        return {"ok": True}
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(exc)) from exc


@app.post("/api/profile/avatar")
async def upload_avatar(
    file: UploadFile = File(...),
    uid: str = Depends(get_current_uid),
):
    try:
        data = await file.read()
        url = db_service.upload_profile_image(uid, file.content_type or "", data)
        return {"publicUrl": url}
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(exc)) from exc


@app.post("/api/ai/tutor")
async def ai_tutor(payload: TutorRequest, uid: str = Depends(get_current_uid)):
    try:
        return await ai_service.get_ai_tutor_response(
            payload.userMessage, payload.history, payload.userProfile
        )
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc


@app.post("/api/ai/simplify-notes")
async def ai_simplify_notes(payload: SimplifyNotesRequest, uid: str = Depends(get_current_uid)):
    try:
        simplified = await ai_service.simplify_notes(payload.notes)
        return {"text": simplified}
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc


@app.post("/api/ai/quiz")
async def ai_quiz(payload: SimplifyNotesRequest, uid: str = Depends(get_current_uid)):
    try:
        questions = await ai_service.generate_quiz_from_notes(payload.notes)
        return {"questions": questions}
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc


@app.post("/api/ai/study-plan")
async def ai_study_plan(payload: StudyPlanRequest, uid: str = Depends(get_current_uid)):
    try:
        plan = await ai_service.generate_ai_study_plan(
            payload.subjects, payload.availability, payload.preferences, payload.userProfile
        )
        return {"plan": plan}
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc
