from typing import Optional

from pydantic import BaseModel, ConfigDict


class DistrictOut(BaseModel):
    id: int
    name: str

    model_config = ConfigDict(from_attributes=True)


class CollectorOut(BaseModel):
    id: int
    district: str
    collector_name: str
    designation: str
    photo_url: str
    photo_source_url: str
    office_address: str
    email: str
    office_phone: str
    official_url: str
    contact_url: str
    verified_as_of: str


class ConstituencySummary(BaseModel):
    """Lightweight shape used for list/grid views."""

    id: int
    name: str
    reservation: str
    district: str
    mla_name: Optional[str] = None
    party: Optional[str] = None
    photo_url: Optional[str] = None
    official_phone: Optional[str] = None
    official_email: Optional[str] = None
    official_contact_address: Optional[str] = None
    official_profile_url: Optional[str] = None
    verified_as_of: Optional[str] = None
    seat_status: str
    status_note: Optional[str] = None
    is_vacant: bool

    model_config = ConfigDict(from_attributes=True)


class ConstituencyDetail(ConstituencySummary):
    """Full shape used for the single-MLA detail page."""

    dob: Optional[str] = None
    education: Optional[str] = None
    occupation: Optional[str] = None
    ministry: Optional[str] = None
    bio: Optional[str] = None
    verified_office_phone: Optional[str] = None
    verified_office_address: Optional[str] = None
    verified_source: Optional[str] = None
    verified_source_url: Optional[str] = None
    official_member_name: Optional[str] = None
    election_winner: Optional[str] = None
    election_party: Optional[str] = None
    election_result_url: Optional[str] = None
    sourced: bool = False


class DashboardStats(BaseModel):
    total_seats: int
    seated: int
    vacant: int
    party_counts: dict[str, int]
    reservation_counts: dict[str, int]
    district_counts: dict[str, int]


class CareerSpecializationOut(BaseModel):
    id: int
    slug: str
    category: str
    name: str
    career_type: str
    typical_qualifications: list[str]
    core_skills: list[str]
    role_examples: list[str]
    sort_order: int


class ProjectCareerPathOut(BaseModel):
    id: int
    demand_level: str
    relevance_note: Optional[str] = None
    specialization: CareerSpecializationOut


class InvestmentProjectSummary(BaseModel):
    id: int
    slug: str
    company_name: str
    project_name: str
    sector: str
    sub_sector: Optional[str] = None
    project_type: str
    status: str
    districts: list[str]
    location_detail: str
    announcement_date: str
    expected_timeline: Optional[str] = None
    investment_crore: Optional[float] = None
    investment_display: Optional[str] = None
    projected_jobs: Optional[int] = None
    jobs_scope: Optional[str] = None
    project_summary: str
    verified_as_of: str
    featured: bool
    career_paths: list[ProjectCareerPathOut]


class InvestmentProjectDetail(InvestmentProjectSummary):
    source_title: str
    source_url: str
    source_published_date: Optional[str] = None
    source_type: str
    company_careers_url: Optional[str] = None
    recruitment_note: str
    is_recruitment_open: bool


class InvestmentSummaryOut(BaseModel):
    total_projects: int
    districts_covered: int
    total_announced_investment_crore: float
    total_projected_jobs: int
    projects_by_sector: dict[str, int]
    projects_by_status: dict[str, int]
    projects_by_district: dict[str, int]
    data_note: str
