import json
from typing import Optional
import firebase_admin
from firebase_admin import auth as firebase_auth, credentials
from fastapi import Header, HTTPException, status
from .config import FIREBASE_PROJECT_ID, FIREBASE_SERVICE_ACCOUNT_JSON


def _init_firebase() -> None:
    if firebase_admin._apps:
        return

    if FIREBASE_SERVICE_ACCOUNT_JSON:
        raw = FIREBASE_SERVICE_ACCOUNT_JSON.strip()
        if raw.startswith("{"):
            cred = credentials.Certificate(json.loads(raw))
        else:
            cred = credentials.Certificate(raw)
        firebase_admin.initialize_app(cred)
    elif FIREBASE_PROJECT_ID:
        firebase_admin.initialize_app(options={"projectId": FIREBASE_PROJECT_ID})
    else:
        firebase_admin.initialize_app()


_init_firebase()


async def get_current_uid(authorization: Optional[str] = Header(default=None)) -> str:
    """Verify Firebase ID token from Authorization header and return the authenticated UID."""
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid Authorization header",
        )

    token = authorization.split(" ", 1)[1].strip()
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Empty bearer token",
        )

    try:
        decoded = firebase_auth.verify_id_token(token)
        uid = decoded.get("uid")
        if not uid:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Token missing uid claim",
            )
        return uid
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid or expired auth token: {exc}",
        ) from exc
