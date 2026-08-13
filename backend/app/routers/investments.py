from collections import Counter
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from app.db.session import get_db
from app.models import (
    CareerSpecialization,
    District,
    InvestmentProject,
    ProjectCareerPath,
)
from app.schemas import (
    InvestmentProjectDetail,
    InvestmentProjectSummary,
    InvestmentSummaryOut,
)
from app.serializers import (
    career_specialization_dict,
    investment_project_detail_dict,
    investment_project_summary_dict,
)

router = APIRouter(prefix="/api/investments", tags=["private investments & careers"])


def _project_query(db: Session):
    return db.query(InvestmentProject).options(
        joinedload(InvestmentProject.districts),
        joinedload(InvestmentProject.career_paths).joinedload(ProjectCareerPath.specialization),
    )


@router.get("/meta")
def investment_filter_metadata(db: Session = Depends(get_db)):
    """All values needed to render district, sector, status and career filters."""
    districts = [row.name for row in db.query(District).order_by(District.name).all()]
    sectors = [
        value[0]
        for value in db.query(InvestmentProject.sector)
        .distinct()
        .order_by(InvestmentProject.sector)
        .all()
    ]
    statuses = [
        value[0]
        for value in db.query(InvestmentProject.status)
        .distinct()
        .order_by(InvestmentProject.status)
        .all()
    ]
    specializations = [
        career_specialization_dict(row)
        for row in db.query(CareerSpecialization)
        .order_by(CareerSpecialization.sort_order, CareerSpecialization.category, CareerSpecialization.name)
        .all()
    ]
    return {
        "districts": districts,
        "sectors": sectors,
        "statuses": statuses,
        "career_types": sorted({row["career_type"] for row in specializations}),
        "categories": sorted({row["category"] for row in specializations}),
        "specializations": specializations,
    }


@router.get("/summary", response_model=InvestmentSummaryOut)
def investment_summary(db: Session = Depends(get_db)):
    rows = _project_query(db).all()
    sector_counts = Counter(row.sector for row in rows)
    status_counts = Counter(row.status for row in rows)
    district_counts = Counter(
        district.name for row in rows for district in row.districts
    )
    return {
        "total_projects": len(rows),
        "districts_covered": len(district_counts),
        "total_announced_investment_crore": round(
            sum(row.investment_crore or 0 for row in rows), 2
        ),
        "total_projected_jobs": sum(row.projected_jobs or 0 for row in rows),
        "projects_by_sector": dict(sorted(sector_counts.items())),
        "projects_by_status": dict(sorted(status_counts.items())),
        "projects_by_district": dict(sorted(district_counts.items())),
        "data_note": (
            "Totals include only values explicitly published by a cited source. "
            "Career paths are sector-based guidance and are not live vacancy counts."
        ),
    }


@router.get("", response_model=list[InvestmentProjectSummary])
def list_investment_projects(
    db: Session = Depends(get_db),
    district: Optional[str] = Query(None, description="Exact Tamil Nadu district name"),
    sector: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    specialization: Optional[str] = Query(None, description="Career specialization slug"),
    career_type: Optional[str] = Query(None, description="IT, engineering, business, etc."),
    q: Optional[str] = Query(None, description="Company, project, sector or location search"),
):
    query = _project_query(db)

    if district:
        query = query.join(InvestmentProject.districts).filter(District.name == district)
    if sector:
        query = query.filter(InvestmentProject.sector == sector)
    if status:
        query = query.filter(InvestmentProject.status == status)
    if specialization or career_type:
        query = query.join(InvestmentProject.career_paths).join(ProjectCareerPath.specialization)
        if specialization:
            query = query.filter(CareerSpecialization.slug == specialization)
        if career_type:
            query = query.filter(CareerSpecialization.career_type == career_type)
    if q:
        like = f"%{q.strip()}%"
        query = query.filter(
            or_(
                InvestmentProject.company_name.ilike(like),
                InvestmentProject.project_name.ilike(like),
                InvestmentProject.sector.ilike(like),
                InvestmentProject.sub_sector.ilike(like),
                InvestmentProject.location_detail.ilike(like),
            )
        )

    rows = (
        query.distinct()
        .order_by(InvestmentProject.featured.desc(), InvestmentProject.announcement_date.desc())
        .all()
    )
    return [investment_project_summary_dict(row) for row in rows]


@router.get("/{project_id}", response_model=InvestmentProjectDetail)
def get_investment_project(project_id: int, db: Session = Depends(get_db)):
    row = _project_query(db).filter(InvestmentProject.id == project_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Investment project not found")
    return investment_project_detail_dict(row)
