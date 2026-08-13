from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models import Ward

router = APIRouter(prefix="/api/wards", tags=["wards"])


@router.get("/search")
def search_ward(
    ward_number: str = Query(..., description="Ward number, e.g. '1'"),
    local_body: Optional[str] = Query(None, description="Corporation / municipality (partial match)"),
    district: Optional[str] = Query(None, description="District (partial match)"),
    db: Session = Depends(get_db),
):
    query = db.query(Ward).filter(Ward.ward_number == ward_number)
    if local_body:
        query = query.filter(Ward.local_body.ilike(f"%{local_body}%"))
    if district:
        query = query.filter(Ward.district.ilike(f"%{district}%"))

    ward = query.first()
    if not ward:
        raise HTTPException(status_code=404, detail="No ward matched those details")

    return {
        "ward_number": ward.ward_number,
        "name": ward.name,
        "local_body": ward.local_body,
        "district": ward.district,
        "councillor_name": ward.councillor_name,
        "councillor_party": ward.councillor_party,
    }
