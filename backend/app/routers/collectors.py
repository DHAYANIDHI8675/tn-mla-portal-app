from typing import Optional

from fastapi import APIRouter, HTTPException, Query

from app.collector_data import get_collector_by_district, get_collectors
from app.schemas import CollectorOut

router = APIRouter(prefix="/api/collectors", tags=["collectors"])


@router.get("", response_model=list[CollectorOut])
def list_collectors(
    q: Optional[str] = Query(None, description="Search by district or collector name"),
):
    records = list(get_collectors())
    if q:
        wanted = q.strip().casefold()
        records = [
            record
            for record in records
            if wanted in record["district"].casefold()
            or wanted in record["collector_name"].casefold()
        ]
    return records


@router.get("/{district_name}", response_model=CollectorOut)
def collector_for_district(district_name: str):
    collector = get_collector_by_district(district_name)
    if collector is None:
        raise HTTPException(status_code=404, detail="District collector not found")
    return collector
