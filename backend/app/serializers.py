import json
from pathlib import Path

from app.models import CareerSpecialization, Constituency, InvestmentProject, ProjectCareerPath


def _json_list(value: str | None) -> list[str]:
    if not value:
        return []
    try:
        parsed = json.loads(value)
        return parsed if isinstance(parsed, list) else []
    except (TypeError, json.JSONDecodeError):
        return []


def career_specialization_dict(row: CareerSpecialization) -> dict:
    return {
        "id": row.id,
        "slug": row.slug,
        "category": row.category,
        "name": row.name,
        "career_type": row.career_type,
        "typical_qualifications": _json_list(row.typical_qualifications),
        "core_skills": _json_list(row.core_skills),
        "role_examples": _json_list(row.role_examples),
        "sort_order": row.sort_order,
    }


def project_career_path_dict(row: ProjectCareerPath) -> dict:
    return {
        "id": row.id,
        "demand_level": row.demand_level,
        "relevance_note": row.relevance_note,
        "specialization": career_specialization_dict(row.specialization),
    }


def investment_project_summary_dict(row: InvestmentProject) -> dict:
    return {
        "id": row.id,
        "slug": row.slug,
        "company_name": row.company_name,
        "project_name": row.project_name,
        "sector": row.sector,
        "sub_sector": row.sub_sector,
        "project_type": row.project_type,
        "status": row.status,
        "districts": sorted(district.name for district in row.districts),
        "location_detail": row.location_detail,
        "announcement_date": row.announcement_date,
        "expected_timeline": row.expected_timeline,
        "investment_crore": row.investment_crore,
        "investment_display": row.investment_display,
        "projected_jobs": row.projected_jobs,
        "jobs_scope": row.jobs_scope,
        "project_summary": row.project_summary,
        "verified_as_of": row.verified_as_of,
        "featured": row.featured,
        "career_paths": [project_career_path_dict(path) for path in row.career_paths],
    }


def investment_project_detail_dict(row: InvestmentProject) -> dict:
    data = investment_project_summary_dict(row)
    data.update(
        {
            "source_title": row.source_title,
            "source_url": row.source_url,
            "source_published_date": row.source_published_date,
            "source_type": row.source_type,
            "company_careers_url": row.company_careers_url,
            "recruitment_note": row.recruitment_note,
            "is_recruitment_open": row.is_recruitment_open,
        }
    )
    return data


def _load_verified_directory() -> dict[int, dict]:
    """Load the official seed as a read-only fallback for older databases.

    An existing installation may have the MLA rows but not have re-run the
    current seed after the official contact fields were added. Keeping this
    fallback in the serializer makes the published phone, email, address,
    profile, and portrait available without inventing values.
    """
    path = Path(__file__).resolve().parent.parent / "seed" / "seats.json"
    try:
        records = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {}
    return {int(record["number"]): record for record in records}


VERIFIED_DIRECTORY = _load_verified_directory()


def verified_record(c: Constituency) -> dict:
    return VERIFIED_DIRECTORY.get(c.id, {})


def official_photo_url(c: Constituency, record: dict, official_member_name: str | None) -> str | None:
    """Return the verified NeVA portrait URL for a serving member."""
    if not official_member_name:
        return None
    return c.photo_url or record.get("official_photo_url")


def important_person_dict(row) -> dict:
    return {
        "id": row.id,
        "name": row.name,
        "role": row.role,
        "phone": row.phone,
        "email": row.email,
        "info": row.info,
        "sort_order": row.sort_order,
        "updated_at": row.updated_at.isoformat() if row.updated_at else None,
    }


def constituency_summary_dict(c: Constituency) -> dict:
    district_name = c.district.name if c.district else None
    record = verified_record(c)
    seat_status = c.seat_status or record.get("seat_status") or "Serving"
    official_member_name = (
        None
        if seat_status.casefold() == "vacant"
        else c.official_member_name or c.mla_name or record.get("official_member_name")
    )
    official_party = c.party or record.get("party")
    return {
        "id": c.id,
        "name": c.name,
        "reservation": c.reservation,
        "district": district_name,
        # The public directory is authoritative for the currently serving
        # member's displayed name; election_winner retains the ECI spelling.
        "mla_name": official_member_name,
        "party": official_party,
        "photo_url": official_photo_url(c, record, official_member_name),
        "official_phone": c.verified_office_phone or record.get("official_phone"),
        "official_email": c.official_email or record.get("official_email"),
        "official_contact_address": c.verified_office_address or record.get("official_contact_address"),
        "official_profile_url": c.official_profile_url or record.get("official_profile_url"),
        "verified_as_of": c.verified_as_of or record.get("verified_as_of"),
        "seat_status": seat_status,
        "status_note": c.status_note or record.get("status_note"),
        "is_vacant": official_member_name is None,
    }


def constituency_detail_dict(c: Constituency) -> dict:
    record = verified_record(c)
    seat_status = c.seat_status or record.get("seat_status") or "Serving"
    official_member_name = (
        None
        if seat_status.casefold() == "vacant"
        else c.official_member_name or c.mla_name or record.get("official_member_name")
    )
    return {
        **constituency_summary_dict(c),
        "dob": c.dob,
        "education": c.education,
        "occupation": c.occupation,
        "ministry": c.ministry,
        "bio": c.bio,
        "verified_office_phone": c.verified_office_phone or record.get("official_phone"),
        "verified_office_address": c.verified_office_address or record.get("official_contact_address"),
        "verified_source": c.verified_source or record.get("verified_source"),
        "verified_source_url": c.verified_source_url or record.get("official_profile_url"),
        "official_member_name": official_member_name,
        "election_winner": c.election_winner or record.get("election_winner"),
        "election_party": c.election_party or record.get("election_party"),
        "election_result_url": c.election_result_url or record.get("election_result_url"),
        "sourced": c.sourced,
        "important_people": [important_person_dict(person) for person in c.important_people],
    }
