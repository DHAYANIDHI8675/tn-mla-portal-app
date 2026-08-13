from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models import Constituency, District, RemovedContent
from app.schemas import DistrictOut
from app.serializers import constituency_summary_dict

router = APIRouter(prefix="/api/districts", tags=["districts"])


@router.get("", response_model=list[DistrictOut])
def list_districts(db: Session = Depends(get_db)):
    return db.query(District).order_by(District.name).all()


@router.get("/{district_name}/constituencies")
def list_constituencies_in_district(district_name: str, db: Session = Depends(get_db)):
    district = db.query(District).filter(District.name == district_name).first()
    if not district:
        raise HTTPException(status_code=404, detail="District not found")

    rows = (
        db.query(Constituency)
        .filter(Constituency.district_id == district.id)
        .order_by(Constituency.name)
        .all()
    )
    removed_ids = {
        int(target_id)
        for (target_id,) in db.query(RemovedContent.target_id)
        .filter(RemovedContent.target_type == "mla")
        .all()
        if str(target_id).isdigit()
    }
    rows = [row for row in rows if row.id not in removed_ids]
    return [constituency_summary_dict(c) for c in rows]
