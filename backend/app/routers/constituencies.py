from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from app.db.session import get_db
from app.models import Constituency, District, RemovedContent
from app.serializers import constituency_detail_dict, constituency_summary_dict

router = APIRouter(prefix="/api/mlas", tags=["mlas"])


@router.get("")
def list_mlas(
    db: Session = Depends(get_db),
    district: Optional[str] = Query(None, description="Filter by district name"),
    party: Optional[str] = Query(None, description="Filter by party abbreviation"),
    q: Optional[str] = Query(None, description="Search MLA name or constituency name"),
):
    """List all 234 constituencies (with current MLA), optionally filtered/searched."""
    query = db.query(Constituency).options(joinedload(Constituency.district))
    removed_ids = [
        int(target_id)
        for (target_id,) in db.query(RemovedContent.target_id)
        .filter(RemovedContent.target_type == "mla")
        .all()
        if str(target_id).isdigit()
    ]
    if removed_ids:
        query = query.filter(Constituency.id.notin_(removed_ids))

    if district:
        query = query.join(District).filter(District.name == district)
    if party:
        query = query.filter(Constituency.party == party)
    if q:
        like = f"%{q}%"
        query = query.filter(
            or_(Constituency.name.ilike(like), Constituency.mla_name.ilike(like))
        )

    rows = query.order_by(Constituency.id).all()
    return [constituency_summary_dict(c) for c in rows]


@router.get("/{constituency_id}")
def get_mla(constituency_id: int, db: Session = Depends(get_db)):
    """Full detail page for one MLA / constituency, keyed by AC number."""
    removed = (
        db.query(RemovedContent.id)
        .filter(RemovedContent.target_type == "mla", RemovedContent.target_id == str(constituency_id))
        .first()
    )
    if removed:
        raise HTTPException(status_code=404, detail="Constituency not found")
    c = (
        db.query(Constituency)
        .options(
            joinedload(Constituency.district),
            joinedload(Constituency.important_people),
        )
        .filter(Constituency.id == constituency_id)
        .first()
    )
    if not c:
        raise HTTPException(status_code=404, detail="Constituency not found")
    return constituency_detail_dict(c)
