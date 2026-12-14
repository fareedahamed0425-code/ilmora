import base64
import json
import os
import secrets
import time
from dataclasses import dataclass
from typing import Any

from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.hkdf import HKDF

SESSION_TTL_SECONDS = 900  # 15 minutes
MAX_SESSIONS = 10_000
HKDF_INFO = b"ilmora-e2ee-v1"


@dataclass
class E2EESession:
    session_id: str
    uid: str
    aes_key: bytes
    expires_at: float


_sessions: dict[str, E2EESession] = {}


def _prune_expired(now: float) -> None:
    expired = [sid for sid, sess in _sessions.items() if sess.expires_at <= now]
    for sid in expired:
        _sessions.pop(sid, None)

    if len(_sessions) >= MAX_SESSIONS:
        # Evict oldest sessions if cap reached
        oldest = sorted(_sessions.items(), key=lambda item: item[1].expires_at)
        for sid, _ in oldest[: max(1, len(_sessions) - MAX_SESSIONS + 1)]:
            _sessions.pop(sid, None)


def create_e2ee_session(uid: str, client_public_key_b64: str) -> dict[str, Any]:
    """Perform ephemeral ECDH P-256 + HKDF-SHA256 key agreement bound to Firebase UID."""
    now = time.time()
    _prune_expired(now)

    try:
        client_spki = base64.b64decode(client_public_key_b64, validate=True)
        client_pub = serialization.load_der_public_key(client_spki)
    except Exception as exc:
        raise ValueError(f"Invalid client public key: {exc}") from exc

    if not isinstance(client_pub, ec.EllipticCurvePublicKey) or not isinstance(
        client_pub.curve, ec.SECP256R1
    ):
        raise ValueError("Client public key must be ECDH P-256 (secp256r1)")

    server_priv = ec.generate_private_key(ec.SECP256R1())
    shared_secret = server_priv.exchange(ec.ECDH(), client_pub)

    session_id = secrets.token_urlsafe(24)
    hkdf = HKDF(
        algorithm=hashes.SHA256(),
        length=32,
        salt=session_id.encode("utf-8"),
        info=HKDF_INFO,
    )
    aes_key = hkdf.derive(shared_secret)

    expires_at = now + SESSION_TTL_SECONDS
    _sessions[session_id] = E2EESession(
        session_id=session_id,
        uid=uid,
        aes_key=aes_key,
        expires_at=expires_at,
    )

    server_spki = server_priv.public_key().public_bytes(
        encoding=serialization.Encoding.DER,
        format=serialization.PublicFormat.SubjectPublicKeyInfo,
    )

    return {
        "sessionId": session_id,
        "serverPublicKey": base64.b64encode(server_spki).decode("ascii"),
        "expiresAt": int(expires_at * 1000),
    }


def get_session(session_id: str, uid: str) -> E2EESession:
    now = time.time()
    sess = _sessions.get(session_id)
    if not sess or sess.expires_at <= now:
        _sessions.pop(session_id, None)
        raise KeyError("E2EE session expired or not found")
    if sess.uid != uid:
        raise PermissionError("E2EE session does not belong to authenticated user")
    return sess


def decrypt_payload(
    session: E2EESession,
    iv_b64: str,
    ciphertext_b64: str,
    method: str,
    path: str,
) -> dict[str, Any]:
    iv = base64.b64decode(iv_b64, validate=True)
    if len(iv) != 12:
        raise ValueError("AES-GCM IV must be 12 bytes")
    ciphertext = base64.b64decode(ciphertext_b64, validate=True)
    aad = f"{session.session_id}:REQ:{method.upper()}:{path}".encode("utf-8")

    plaintext = AESGCM(session.aes_key).decrypt(iv, ciphertext, aad)
    return json.loads(plaintext.decode("utf-8"))


def encrypt_payload(
    session: E2EESession,
    data: Any,
    method: str,
    path: str,
) -> dict[str, str]:
    iv = os.urandom(12)
    aad = f"{session.session_id}:RES:{method.upper()}:{path}".encode("utf-8")
    plaintext = json.dumps(data, separators=(",", ":")).encode("utf-8")
    ciphertext = AESGCM(session.aes_key).encrypt(iv, plaintext, aad)
    return {
        "iv": base64.b64encode(iv).decode("ascii"),
        "ciphertext": base64.b64encode(ciphertext).decode("ascii"),
    }
