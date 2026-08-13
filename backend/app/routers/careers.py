from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models import CareerSpecialization
from app.schemas import CareerSpecializationOut
from app.serializers import career_specialization_dict

router = APIRouter(prefix="/api/careers", tags=["career specializations"])


@router.get("/specializations", response_model=list[CareerSpecializationOut])
def list_specializations(
    db: Session = Depends(get_db),
    category: Optional[str] = Query(None),
    career_type: Optional[str] = Query(None),
):
    query = db.query(CareerSpecialization)
    if category:
        query = query.filter(CareerSpecialization.category == category)
    if career_type:
        query = query.filter(CareerSpecialization.career_type == career_type)
    rows = query.order_by(
        CareerSpecialization.sort_order,
        CareerSpecialization.category,
        CareerSpecialization.name,
    ).all()
    return [career_specialization_dict(row) for row in rows]


@router.get("/specializations/{slug}", response_model=CareerSpecializationOut)
def get_specialization(slug: str, db: Session = Depends(get_db)):
    row = db.query(CareerSpecialization).filter(CareerSpecialization.slug == slug).first()
    if not row:
        raise HTTPException(status_code=404, detail="Career specialization not found")
    return career_specialization_dict(row)
