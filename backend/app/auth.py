"""Password hashing and signed-session helpers for the single owner account."""

from __future__ import annotations

import base64
import binascii
import hashlib
import hmac
import json
import secrets
import time
from typing import Annotated

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db.session import get_db
from app.models import AdminAccount


bearer_scheme = HTTPBearer(auto_error=False)
PASSWORD_ITERATIONS = 310_000


def _encode_part(value: bytes) -> str:
    return base64.urlsafe_b64encode(value).rstrip(b"=").decode("ascii")


def _decode_part(value: str) -> bytes:
    padding = "=" * (-len(value) % 4)
    return base64.urlsafe_b64decode(value + padding)


def hash_admin_password(password: str, salt_hex: str | None = None) -> tuple[str, str]:
    salt_hex = salt_hex or secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        bytes.fromhex(salt_hex),
        PASSWORD_ITERATIONS,
    )
    return salt_hex, digest.hex()


def verify_admin_password(password: str, salt_hex: str, expected_hash: str) -> bool:
    try:
        _, actual_hash = hash_admin_password(password, salt_hex)
    except (ValueError, TypeError):
        return False
    return hmac.compare_digest(actual_hash, expected_hash)


def create_admin_token(email: str, account_id: int, token_version: int) -> tuple[str, int]:
    settings = get_settings()
    now = int(time.time())
    expires_at = now + max(settings.admin_token_minutes, 5) * 60
    header = _encode_part(json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode())
    payload = _encode_part(
        json.dumps(
            {
                "sub": email,
                "aid": account_id,
                "ver": token_version,
                "role": "admin",
                "iat": now,
                "exp": expires_at,
            },
            separators=(",", ":"),
        ).encode()
    )
    message = f"{header}.{payload}".encode()
    signature = _encode_part(
        hmac.new(settings.admin_token_secret.encode(), message, hashlib.sha256).digest()
    )
    return f"{header}.{payload}.{signature}", expires_at


def decode_admin_token(token: str) -> dict:
    settings = get_settings()
    try:
        header, payload, signature = token.split(".")
        message = f"{header}.{payload}".encode()
        expected = _encode_part(
            hmac.new(settings.admin_token_secret.encode(), message, hashlib.sha256).digest()
        )
        if not hmac.compare_digest(signature, expected):
            raise ValueError("invalid signature")
        data = json.loads(_decode_part(payload))
        if data.get("role") != "admin":
            raise ValueError("invalid role")
        if int(data.get("exp", 0)) <= int(time.time()):
            raise ValueError("expired token")
        int(data.get("aid", 0))
        int(data.get("ver", 0))
        return data
    except (ValueError, TypeError, KeyError, AttributeError, UnicodeDecodeError, binascii.Error, json.JSONDecodeError) as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Your admin session is invalid or has expired.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc


def require_admin(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
    db: Annotated[Session, Depends(get_db)],
) -> dict:
    if credentials is None or credentials.scheme.casefold() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Administrator sign-in is required.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    data = decode_admin_token(credentials.credentials)
    account = db.query(AdminAccount).filter(AdminAccount.id == int(data["aid"])).first()
    if (
        not account
        or int(data["ver"]) != account.token_version
        or not hmac.compare_digest(str(data.get("sub", "")).casefold(), account.email.casefold())
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Your admin session is invalid or has expired.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return {
        **data,
        "id": account.id,
        "name": account.display_name,
        "email": account.email,
        "role": "Owner",
    }
