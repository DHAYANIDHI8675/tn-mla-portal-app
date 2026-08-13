from collections import Counter

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session, joinedload

from app.db.session import get_db
from app.models import Constituency, RemovedContent
from app.schemas import DashboardStats

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


@router.get("", response_model=DashboardStats)
def get_dashboard(db: Session = Depends(get_db)):
    rows = db.query(Constituency).options(joinedload(Constituency.district)).all()
    removed_ids = {
        int(target_id)
        for (target_id,) in db.query(RemovedContent.target_id)
        .filter(RemovedContent.target_type == "mla")
        .all()
        if str(target_id).isdigit()
    }
    rows = [row for row in rows if row.id not in removed_ids]

    seated_rows = [c for c in rows if c.mla_name]

    return DashboardStats(
        total_seats=len(rows),
        seated=len(seated_rows),
        vacant=len(rows) - len(seated_rows),
        party_counts=dict(Counter(c.party for c in seated_rows if c.party)),
        reservation_counts=dict(Counter(c.reservation for c in rows)),
        district_counts=dict(Counter(c.district.name for c in rows if c.district)),
    )
