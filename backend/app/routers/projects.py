from typing import Optional

from fastapi import APIRouter, Query

from app.project_data import get_projects, get_projects_by_district
from app.schemas import ProjectOut

router = APIRouter(prefix="/api/projects", tags=["projects"])


@router.get("", response_model=list[ProjectOut])
def list_projects(
    district: Optional[str] = Query(None, description="Filter by exact district name"),
    category: Optional[str] = Query(None, description="Filter by 'IT' or 'Non-IT'"),
    q: Optional[str] = Query(None, description="Search by project title or sector"),
):
    records = list(get_projects_by_district(district))

    if category:
        wanted_category = category.strip().casefold()
        records = [r for r in records if r["category"].casefold() == wanted_category]

    if q:
        wanted = q.strip().casefold()
        records = [
            r for r in records
            if wanted in r["title"].casefold() or wanted in r["sector"].casefold()
        ]

    return records


@router.get("/districts", response_model=list[str])
def list_project_districts():
    """Distinct districts that currently have upcoming-project entries."""
    return sorted({r["district"] for r in get_projects()})
