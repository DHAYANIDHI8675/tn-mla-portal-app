"""Protected administration endpoints for the TN MLA portal."""

from __future__ import annotations

import hmac
import json
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from pydantic import BaseModel, Field
from sqlalchemy import func, or_
from sqlalchemy.orm import Session, joinedload

from app.auth import create_admin_token, require_admin, verify_admin_password, hash_admin_password
from app.config import get_settings
from app.db.session import get_db
from app.models import (
    AdminAccount,
    ContentUpdate,
    Constituency,
    District,
    ImportantPerson,
    RemovedContent,
)
from app.serializers import constituency_detail_dict


router = APIRouter(prefix="/api/admin", tags=["admin"])
settings = get_settings()
SEED_DIR = Path(__file__).resolve().parent.parent.parent / "seed"

SOURCE_FILES = {
    "mla-directory": {
        "file": "seats.json",
        "label": "MLA directory",
        "description": "Constituencies, serving members, public contacts and official verification links.",
    },
    "collectors": {
        "file": "collectors.json",
        "label": "District collectors",
        "description": "Collector names, offices, contact details and government source pages.",
    },
    "investments": {
        "file": "investment_projects.json",
        "label": "Investment projects",
        "description": "Source-linked private investment and expansion announcements.",
    },
    "careers": {
        "file": "career_specializations.json",
        "label": "Career specializations",
        "description": "Career categories, common qualifications, roles and skills.",
    },
    "biographies": {
        "file": "extra.json",
        "label": "Extended biographies",
        "description": "Curated biographical additions keyed by constituency number.",
    },
    "verification": {
        "file": "mla_verification_report.json",
        "label": "Verification report",
        "description": "Private audit summary for the current official MLA directory sync.",
    },
}

# Small in-memory throttle. It protects a single-process local deployment from
# rapid guessing without introducing another service or database table.
FAILED_LOGINS: dict[str, list[float]] = {}
FAILED_RECOVERIES: dict[str, list[float]] = {}
LOGIN_WINDOW_SECONDS = 15 * 60
LOGIN_LIMIT = 5


class AdminLogin(BaseModel):
    email: str = Field(min_length=3, max_length=200)
    password: str = Field(min_length=1, max_length=300)


class AdminRecoveryRequest(BaseModel):
    email: str = Field(min_length=3, max_length=200)
    recovery_code: str = Field(min_length=1, max_length=300)
    new_password: str = Field(min_length=10, max_length=300)
    confirm_password: str = Field(min_length=10, max_length=300)


class AdminMlaUpdate(BaseModel):
    name: str | None = Field(default=None, max_length=150)
    reservation: str | None = Field(default=None, max_length=20)
    mla_name: str | None = Field(default=None, max_length=150)
    party: str | None = Field(default=None, max_length=80)
    dob: str | None = Field(default=None, max_length=50)
    education: str | None = None
    occupation: str | None = None
    ministry: str | None = None
    bio: str | None = None
    photo_url: str | None = Field(default=None, max_length=700)
    verified_office_phone: str | None = Field(default=None, max_length=150)
    verified_office_address: str | None = None
    verified_source: str | None = Field(default=None, max_length=200)
    verified_source_url: str | None = Field(default=None, max_length=700)
    verified_as_of: str | None = Field(default=None, max_length=20)
    official_email: str | None = Field(default=None, max_length=200)
    official_profile_url: str | None = Field(default=None, max_length=700)
    official_member_name: str | None = Field(default=None, max_length=200)
    seat_status: str | None = Field(default=None, max_length=30)
    status_note: str | None = None


class AdminMlaCreate(AdminMlaUpdate):
    id: int = Field(ge=1, le=9999)
    name: str = Field(min_length=1, max_length=150)
    district: str = Field(min_length=1, max_length=100)


class AdminProfileUpdate(BaseModel):
    display_name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=3, max_length=200)
    current_password: str = Field(min_length=1, max_length=300)


class AdminPasswordUpdate(BaseModel):
    current_password: str = Field(min_length=1, max_length=300)
    new_password: str = Field(min_length=10, max_length=300)
    confirm_password: str = Field(min_length=10, max_length=300)


class RemoveRecordRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=300)
    confirmation: str = Field(min_length=1, max_length=80)


class ImportantPersonInput(BaseModel):
    name: str = Field(min_length=1, max_length=180)
    role: str | None = Field(default=None, max_length=180)
    phone: str | None = Field(default=None, max_length=80)
    email: str | None = Field(default=None, max_length=200)
    info: str | None = None


class ImportantPeopleUpdate(BaseModel):
    people: list[ImportantPersonInput] = Field(default_factory=list, max_length=4)


def _login_key(request: Request, email: str) -> str:
    address = request.client.host if request.client else "unknown"
    return f"{address}:{email.casefold()}"


def _recent_failures(key: str, store: dict[str, list[float]] = FAILED_LOGINS) -> list[float]:
    cutoff = time.time() - LOGIN_WINDOW_SECONDS
    failures = [attempt for attempt in store.get(key, []) if attempt >= cutoff]
    if failures:
        store[key] = failures
    else:
        store.pop(key, None)
    return failures


def _clean_text(value: Any) -> Any:
    if not isinstance(value, str):
        return value
    value = value.strip()
    return value or None


def _source_payload(source_key: str) -> tuple[dict, Any, Path]:
    source = SOURCE_FILES.get(source_key)
    if not source:
        raise HTTPException(status_code=404, detail="Data source not found")
    path = SEED_DIR / source["file"]
    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise HTTPException(status_code=503, detail="The source file is currently unavailable") from exc
    return source, payload, path


def _record_count(payload: Any) -> int:
    return len(payload) if isinstance(payload, (list, dict)) else 1


def _write_audit(
    db: Session,
    *,
    target_type: str,
    target_id: str,
    target_label: str,
    summary: str,
    changes: dict,
    admin_email: str,
) -> None:
    db.add(
        ContentUpdate(
            target_type=target_type,
            target_id=target_id,
            target_label=target_label,
            summary=summary,
            changes_json=json.dumps(changes, ensure_ascii=False, default=str),
            updated_by=admin_email,
        )
    )


def _admin_mla_dict(row: Constituency) -> dict:
    data = constituency_detail_dict(row)
    data.update(
        {
            "verified_source": row.verified_source,
            "verified_source_url": row.verified_source_url,
            "database_values": {
                "mla_name": row.mla_name,
                "official_member_name": row.official_member_name,
                "party": row.party,
                "photo_url": row.photo_url,
            },
        }
    )
    return data


def _get_mla_or_404(db: Session, constituency_id: int) -> Constituency:
    row = (
        db.query(Constituency)
        .options(
            joinedload(Constituency.district),
            joinedload(Constituency.important_people),
        )
        .filter(Constituency.id == constituency_id)
        .first()
    )
    if not row:
        raise HTTPException(status_code=404, detail="Constituency not found")
    return row


def _get_admin_account(db: Session, admin: dict) -> AdminAccount:
    account = db.query(AdminAccount).filter(AdminAccount.id == admin["id"]).first()
    if not account:
        raise HTTPException(status_code=401, detail="Administrator account is unavailable")
    return account


def _admin_identity(account: AdminAccount) -> dict:
    return {
        "id": account.id,
        "email": account.email,
        "name": account.display_name,
        "role": "Owner",
        "updated_at": account.updated_at.isoformat() if account.updated_at else None,
    }


def _issue_session(account: AdminAccount, message: str) -> dict:
    token, expires_at = create_admin_token(account.email, account.id, account.token_version)
    return {
        "message": message,
        "access_token": token,
        "token_type": "bearer",
        "expires_at": expires_at,
        "admin": _admin_identity(account),
    }


def _removed_mla_ids(db: Session) -> list[int]:
    rows = (
        db.query(RemovedContent.target_id)
        .filter(RemovedContent.target_type == "mla")
        .all()
    )
    return [int(target_id) for (target_id,) in rows if str(target_id).isdigit()]


def _require_current_password(account: AdminAccount, password: str) -> None:
    if not verify_admin_password(password, account.password_salt, account.password_hash):
        raise HTTPException(status_code=401, detail="Your current password is incorrect")


def _validate_new_password(password: str) -> None:
    checks = (
        any(character.islower() for character in password),
        any(character.isupper() for character in password),
        any(character.isdigit() for character in password),
        any(not character.isalnum() for character in password),
    )
    if len(password) < 10 or not all(checks):
        raise HTTPException(
            status_code=422,
            detail="Use at least 10 characters with uppercase, lowercase, a number and a symbol",
        )


@router.post("/login")
def login(payload: AdminLogin, request: Request, db: Session = Depends(get_db)):
    key = _login_key(request, payload.email)
    if len(_recent_failures(key)) >= LOGIN_LIMIT:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many sign-in attempts. Please wait 15 minutes and try again.",
        )

    account = db.query(AdminAccount).order_by(AdminAccount.id).first()
    valid_email = bool(account) and hmac.compare_digest(
        payload.email.strip().casefold(), account.email.casefold()
    )
    valid_password = bool(account) and verify_admin_password(
        payload.password, account.password_salt, account.password_hash
    )
    if not (valid_email and valid_password):
        FAILED_LOGINS.setdefault(key, []).append(time.time())
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="The email or password is incorrect.",
        )

    FAILED_LOGINS.pop(key, None)
    return _issue_session(account, "Signed in successfully.")


@router.get("/recovery-hint")
def recovery_hint():
    return {"hint": settings.admin_recovery_hint}


@router.post("/recover")
def recover_password(payload: AdminRecoveryRequest, request: Request, db: Session = Depends(get_db)):
    key = _login_key(request, payload.email)
    if len(_recent_failures(key, FAILED_RECOVERIES)) >= LOGIN_LIMIT:
        raise HTTPException(status_code=429, detail="Too many recovery attempts. Please wait 15 minutes and try again.")
    account = db.query(AdminAccount).order_by(AdminAccount.id).first()
    valid_email = bool(account) and hmac.compare_digest(payload.email.strip().casefold(), account.email.casefold())
    valid_code = hmac.compare_digest(payload.recovery_code, settings.admin_recovery_code)
    if not (valid_email and valid_code):
        FAILED_RECOVERIES.setdefault(key, []).append(time.time())
        raise HTTPException(status_code=401, detail="The email or recovery code is incorrect.")
    if payload.new_password != payload.confirm_password:
        raise HTTPException(status_code=422, detail="The new password confirmation does not match")
    if verify_admin_password(payload.new_password, account.password_salt, account.password_hash):
        raise HTTPException(status_code=422, detail="Choose a password you have not already been using")
    _validate_new_password(payload.new_password)
    account.password_salt, account.password_hash = hash_admin_password(payload.new_password)
    account.token_version += 1
    _write_audit(db, target_type="admin_account", target_id=str(account.id), target_label="Administrator account", summary="Recovered administrator access and changed password", changes={"password": {"before": "protected", "after": "recovered and updated"}}, admin_email=account.email)
    db.commit()
    db.refresh(account)
    FAILED_RECOVERIES.pop(key, None)
    FAILED_LOGINS.pop(key, None)
    return _issue_session(account, "Password reset successfully. Older sessions were signed out.")


@router.get("/me")
def current_admin(admin: Annotated[dict, Depends(require_admin)]):
    return {
        "id": admin["id"],
        "email": admin["email"],
        "name": admin["name"],
        "role": admin["role"],
    }


@router.get("/settings")
def get_settings_profile(
    admin: Annotated[dict, Depends(require_admin)],
    db: Session = Depends(get_db),
):
    return _admin_identity(_get_admin_account(db, admin))


@router.put("/settings/profile")
def update_settings_profile(
    payload: AdminProfileUpdate,
    admin: Annotated[dict, Depends(require_admin)],
    db: Session = Depends(get_db),
):
    account = _get_admin_account(db, admin)
    _require_current_password(account, payload.current_password)
    display_name = payload.display_name.strip()
    email = payload.email.strip().casefold()
    if "@" not in email or email.startswith("@") or email.endswith("@"):
        raise HTTPException(status_code=422, detail="Enter a valid administrator email address")
    duplicate = (
        db.query(AdminAccount)
        .filter(AdminAccount.email == email, AdminAccount.id != account.id)
        .first()
    )
    if duplicate:
        raise HTTPException(status_code=409, detail="That administrator email is already in use")
    changes = {}
    if account.display_name != display_name:
        changes["display_name"] = {"before": account.display_name, "after": display_name}
        account.display_name = display_name
    if account.email != email:
        changes["email"] = {"before": account.email, "after": email}
        account.email = email
    if not changes:
        return {"message": "Your account details are already up to date.", "admin": _admin_identity(account)}
    account.token_version += 1
    _write_audit(
        db,
        target_type="admin_account",
        target_id=str(account.id),
        target_label="Administrator account",
        summary="Updated administrator identity",
        changes=changes,
        admin_email=account.email,
    )
    db.commit()
    db.refresh(account)
    return _issue_session(account, "Administrator details updated.")


@router.put("/settings/password")
def update_settings_password(
    payload: AdminPasswordUpdate,
    admin: Annotated[dict, Depends(require_admin)],
    db: Session = Depends(get_db),
):
    account = _get_admin_account(db, admin)
    _require_current_password(account, payload.current_password)
    if payload.new_password != payload.confirm_password:
        raise HTTPException(status_code=422, detail="The new password confirmation does not match")
    if verify_admin_password(payload.new_password, account.password_salt, account.password_hash):
        raise HTTPException(status_code=422, detail="Choose a password you have not already been using")
    _validate_new_password(payload.new_password)
    account.password_salt, account.password_hash = hash_admin_password(payload.new_password)
    account.token_version += 1
    _write_audit(
        db,
        target_type="admin_account",
        target_id=str(account.id),
        target_label="Administrator account",
        summary="Changed administrator password",
        changes={"password": {"before": "protected", "after": "updated"}},
        admin_email=account.email,
    )
    db.commit()
    db.refresh(account)
    return _issue_session(account, "Password changed and older sessions signed out.")


@router.get("/overview")
def overview(
    admin: Annotated[dict, Depends(require_admin)],
    db: Session = Depends(get_db),
):
    removed_ids = _removed_mla_ids(db)
    active_filter = Constituency.id.notin_(removed_ids) if removed_ids else True
    total = db.query(func.count(Constituency.id)).filter(active_filter).scalar() or 0
    serving = (
        db.query(func.count(Constituency.id))
        .filter(active_filter, func.lower(Constituency.seat_status) != "vacant")
        .scalar()
        or 0
    )
    contact_ready = (
        db.query(func.count(Constituency.id))
        .filter(
            active_filter,
            or_(
                Constituency.verified_office_phone.isnot(None),
                Constituency.official_email.isnot(None),
            )
        )
        .scalar()
        or 0
    )
    update_count = db.query(func.count(ContentUpdate.id)).scalar() or 0
    last_update = db.query(ContentUpdate).order_by(ContentUpdate.created_at.desc()).first()
    return {
        "total_constituencies": total,
        "serving_members": serving,
        "vacant_seats": max(total - serving, 0),
        "contact_ready": contact_ready,
        "source_files": len(SOURCE_FILES),
        "recorded_updates": update_count,
        "last_update_at": last_update.created_at.isoformat() if last_update else None,
        "admin_email": admin["email"],
        "removed_records": len(removed_ids),
    }


@router.get("/mlas")
def list_mlas(
    admin: Annotated[dict, Depends(require_admin)],
    db: Session = Depends(get_db),
    q: str | None = Query(default=None, max_length=120),
):
    query = db.query(Constituency).options(joinedload(Constituency.district))
    removed_ids = _removed_mla_ids(db)
    if removed_ids:
        query = query.filter(Constituency.id.notin_(removed_ids))
    if q:
        like = f"%{q.strip()}%"
        query = query.filter(
            or_(
                Constituency.name.ilike(like),
                Constituency.mla_name.ilike(like),
                Constituency.official_member_name.ilike(like),
                Constituency.party.ilike(like),
            )
        )
    rows = query.order_by(Constituency.id).all()
    return [
        {
            "id": row.id,
            "name": row.name,
            "district": row.district.name if row.district else None,
            "mla_name": row.official_member_name or row.mla_name,
            "party": row.party,
            "seat_status": row.seat_status,
            "verified_as_of": row.verified_as_of,
            "has_phone": bool(row.verified_office_phone),
            "has_email": bool(row.official_email),
        }
        for row in rows
    ]


@router.post("/mlas", status_code=status.HTTP_201_CREATED)
def create_mla(
    payload: AdminMlaCreate,
    admin: Annotated[dict, Depends(require_admin)],
    db: Session = Depends(get_db),
):
    existing = db.query(Constituency).filter(Constituency.id == payload.id).first()
    if existing:
        removed = (
            db.query(RemovedContent)
            .filter(RemovedContent.target_type == "mla", RemovedContent.target_id == str(payload.id))
            .first()
        )
        detail = "This AC number is removed; restore it before editing" if removed else "That AC number already exists"
        raise HTTPException(status_code=409, detail=detail)

    district_name = payload.district.strip()
    district = db.query(District).filter(func.lower(District.name) == district_name.casefold()).first()
    if not district:
        district = District(name=district_name)
        db.add(district)
        db.flush()

    values = payload.model_dump(exclude={"id", "district"})
    values = {key: _clean_text(value) for key, value in values.items()}
    values["name"] = payload.name.strip()
    values["reservation"] = values.get("reservation") or "General"
    values["seat_status"] = values.get("seat_status") or "Serving"
    if values["seat_status"].casefold() == "vacant":
        values["mla_name"] = None
        values["official_member_name"] = None
        values["party"] = None
    row = Constituency(id=payload.id, district_id=district.id, **values)
    db.add(row)
    _write_audit(
        db,
        target_type="mla",
        target_id=str(row.id),
        target_label=f"AC {row.id} · {row.name}",
        summary="Created and published constituency record",
        changes={"created": {"after": {"name": row.name, "district": district.name}}},
        admin_email=admin["email"],
    )
    db.commit()
    return {"message": "New record created and published.", "record": _admin_mla_dict(_get_mla_or_404(db, row.id))}


@router.get("/removed")
def list_removed_content(
    admin: Annotated[dict, Depends(require_admin)],
    db: Session = Depends(get_db),
):
    rows = (
        db.query(RemovedContent)
        .filter(RemovedContent.target_type == "mla")
        .order_by(RemovedContent.removed_at.desc())
        .all()
    )
    return [
        {
            "id": row.id,
            "target_id": int(row.target_id) if row.target_id.isdigit() else row.target_id,
            "target_label": row.target_label,
            "snapshot": json.loads(row.snapshot_json),
            "removed_by": row.removed_by,
            "removed_at": row.removed_at.isoformat() if row.removed_at else None,
        }
        for row in rows
    ]


@router.get("/mlas/{constituency_id}")
def get_mla(
    constituency_id: int,
    admin: Annotated[dict, Depends(require_admin)],
    db: Session = Depends(get_db),
):
    return _admin_mla_dict(_get_mla_or_404(db, constituency_id))


@router.put("/mlas/{constituency_id}")
def update_mla(
    constituency_id: int,
    payload: AdminMlaUpdate,
    admin: Annotated[dict, Depends(require_admin)],
    db: Session = Depends(get_db),
):
    row = _get_mla_or_404(db, constituency_id)
    patch = payload.model_dump(exclude_unset=True)
    if "name" in patch and not (patch["name"] or "").strip():
        raise HTTPException(status_code=422, detail="Constituency name cannot be empty")
    changes: dict[str, dict[str, Any]] = {}

    for field, incoming in patch.items():
        value = _clean_text(incoming)
        current = getattr(row, field)
        if current != value:
            changes[field] = {"before": current, "after": value}
            setattr(row, field, value)

    if not changes:
        return {"message": "No changes were needed.", "record": _admin_mla_dict(row)}

    if row.seat_status and row.seat_status.casefold() == "vacant":
        row.mla_name = None
        row.official_member_name = None
        row.party = None

    _write_audit(
        db,
        target_type="mla",
        target_id=str(row.id),
        target_label=f"AC {row.id} · {row.name}",
        summary=f"Updated {len(changes)} MLA profile field{'s' if len(changes) != 1 else ''}",
        changes=changes,
        admin_email=admin["email"],
    )
    db.commit()
    updated = _get_mla_or_404(db, constituency_id)
    return {"message": "Profile updated and published.", "record": _admin_mla_dict(updated)}


@router.delete("/mlas/{constituency_id}")
def remove_mla(
    constituency_id: int,
    payload: RemoveRecordRequest,
    admin: Annotated[dict, Depends(require_admin)],
    db: Session = Depends(get_db),
):
    row = _get_mla_or_404(db, constituency_id)
    account = _get_admin_account(db, admin)
    _require_current_password(account, payload.current_password)
    expected = f"REMOVE {constituency_id}"
    if payload.confirmation.strip().upper() != expected:
        raise HTTPException(status_code=422, detail=f"Type {expected} to confirm removal")
    existing = (
        db.query(RemovedContent)
        .filter(RemovedContent.target_type == "mla", RemovedContent.target_id == str(constituency_id))
        .first()
    )
    if existing:
        raise HTTPException(status_code=409, detail="This record has already been removed")
    snapshot = _admin_mla_dict(row)
    marker = RemovedContent(
        target_type="mla",
        target_id=str(row.id),
        target_label=f"AC {row.id} · {row.name}",
        snapshot_json=json.dumps(snapshot, ensure_ascii=False, default=str),
        removed_by=account.email,
    )
    db.add(marker)
    _write_audit(
        db,
        target_type="mla",
        target_id=str(row.id),
        target_label=marker.target_label,
        summary="Removed constituency record from the public portal",
        changes={"visibility": {"before": "public", "after": "removed"}},
        admin_email=account.email,
    )
    db.commit()
    return {"message": "Record removed from the public portal. It can be restored from Removed items."}


@router.post("/mlas/{constituency_id}/restore")
def restore_mla(
    constituency_id: int,
    admin: Annotated[dict, Depends(require_admin)],
    db: Session = Depends(get_db),
):
    marker = (
        db.query(RemovedContent)
        .filter(RemovedContent.target_type == "mla", RemovedContent.target_id == str(constituency_id))
        .first()
    )
    if not marker:
        raise HTTPException(status_code=404, detail="Removed record not found")
    _get_mla_or_404(db, constituency_id)
    label = marker.target_label
    db.delete(marker)
    _write_audit(
        db,
        target_type="mla",
        target_id=str(constituency_id),
        target_label=label,
        summary="Restored constituency record to the public portal",
        changes={"visibility": {"before": "removed", "after": "public"}},
        admin_email=admin["email"],
    )
    db.commit()
    return {"message": "Record restored and visible on the public portal."}


@router.put("/mlas/{constituency_id}/important-people")
def update_important_people(
    constituency_id: int,
    payload: ImportantPeopleUpdate,
    admin: Annotated[dict, Depends(require_admin)],
    db: Session = Depends(get_db),
):
    row = _get_mla_or_404(db, constituency_id)
    previous = [
        {"name": person.name, "role": person.role, "phone": person.phone, "email": person.email}
        for person in row.important_people
    ]
    db.query(ImportantPerson).filter(ImportantPerson.constituency_id == constituency_id).delete(
        synchronize_session=False
    )
    for index, person in enumerate(payload.people):
        data = {key: _clean_text(value) for key, value in person.model_dump().items()}
        if not data["name"]:
            raise HTTPException(status_code=422, detail="Every important contact needs a name")
        db.add(
            ImportantPerson(
                constituency_id=constituency_id,
                sort_order=index,
                **data,
            )
        )
    current = [person.model_dump() for person in payload.people]
    _write_audit(
        db,
        target_type="important_people",
        target_id=str(row.id),
        target_label=f"AC {row.id} · {row.name}",
        summary=f"Published {len(current)} important contact{'s' if len(current) != 1 else ''}",
        changes={"before": previous, "after": current},
        admin_email=admin["email"],
    )
    db.commit()
    updated = _get_mla_or_404(db, constituency_id)
    return {"message": "Important contacts updated.", "record": _admin_mla_dict(updated)}


@router.get("/sources")
def list_sources(admin: Annotated[dict, Depends(require_admin)]):
    sources = []
    for key, source in SOURCE_FILES.items():
        try:
            _, payload, path = _source_payload(key)
            stat = path.stat()
            sources.append(
                {
                    "key": key,
                    "label": source["label"],
                    "description": source["description"],
                    "file_name": source["file"],
                    "record_count": _record_count(payload),
                    "size_bytes": stat.st_size,
                    "modified_at": datetime.fromtimestamp(stat.st_mtime, tz=timezone.utc).isoformat(),
                    "status": "available",
                }
            )
        except HTTPException:
            sources.append(
                {
                    "key": key,
                    "label": source["label"],
                    "description": source["description"],
                    "file_name": source["file"],
                    "record_count": 0,
                    "size_bytes": 0,
                    "modified_at": None,
                    "status": "unavailable",
                }
            )
    return sources


@router.get("/sources/{source_key}")
def inspect_source(
    source_key: str,
    admin: Annotated[dict, Depends(require_admin)],
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
):
    source, payload, _ = _source_payload(source_key)
    if isinstance(payload, list):
        records = payload[offset : offset + limit]
    elif isinstance(payload, dict):
        records = [
            {"key": key, "value": value}
            for key, value in list(payload.items())[offset : offset + limit]
        ]
    else:
        records = [payload] if offset == 0 else []
    return {
        "key": source_key,
        "label": source["label"],
        "file_name": source["file"],
        "total": _record_count(payload),
        "offset": offset,
        "limit": limit,
        "records": records,
    }


@router.get("/updates")
def list_updates(
    admin: Annotated[dict, Depends(require_admin)],
    db: Session = Depends(get_db),
    limit: int = Query(default=50, ge=1, le=200),
):
    rows = db.query(ContentUpdate).order_by(ContentUpdate.created_at.desc()).limit(limit).all()
    return [
        {
            "id": row.id,
            "target_type": row.target_type,
            "target_id": row.target_id,
            "target_label": row.target_label,
            "summary": row.summary,
            "changes": json.loads(row.changes_json),
            "updated_by": row.updated_by,
            "created_at": row.created_at.isoformat() if row.created_at else None,
        }
        for row in rows
    ]
