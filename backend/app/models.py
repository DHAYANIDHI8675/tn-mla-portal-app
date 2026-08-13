from datetime import datetime, timezone

from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, String, Table, Text, UniqueConstraint
from sqlalchemy.orm import relationship

from app.db.session import Base


project_districts = Table(
    "project_districts",
    Base.metadata,
    Column("project_id", ForeignKey("investment_projects.id", ondelete="CASCADE"), primary_key=True),
    Column("district_id", ForeignKey("districts.id", ondelete="CASCADE"), primary_key=True),
)


class District(Base):
    __tablename__ = "districts"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(100), unique=True, nullable=False, index=True)

    constituencies = relationship("Constituency", back_populates="district")
    investment_projects = relationship(
        "InvestmentProject",
        secondary=project_districts,
        back_populates="districts",
    )


class Constituency(Base):
    """One of the 234 Tamil Nadu Legislative Assembly seats."""

    __tablename__ = "constituencies"

    id = Column(Integer, primary_key=True)  # matches the official AC number (1-234)
    name = Column(String(150), nullable=False, index=True)
    reservation = Column(String(20), nullable=False, default="General")  # General / SC / ST

    district_id = Column(Integer, ForeignKey("districts.id"), nullable=False)
    district = relationship("District", back_populates="constituencies")
    important_people = relationship(
        "ImportantPerson",
        back_populates="constituency",
        cascade="all, delete-orphan",
        order_by="ImportantPerson.sort_order",
    )

    # Current MLA — seat may be vacant pending a by-election.
    mla_name = Column(String(150), nullable=True)
    party = Column(String(50), nullable=True)

    # Extended biographical fields (sparse — sourced for a subset of members).
    dob = Column(String(50), nullable=True)
    education = Column(Text, nullable=True)
    occupation = Column(Text, nullable=True)
    ministry = Column(Text, nullable=True)
    bio = Column(Text, nullable=True)
    photo_url = Column(String(300), nullable=True)

    verified_office_phone = Column(String(150), nullable=True)
    verified_office_address = Column(Text, nullable=True)
    verified_source = Column(String(200), nullable=True)
    verified_source_url = Column(String(500), nullable=True)
    verified_as_of = Column(String(20), nullable=True)
    official_email = Column(String(200), nullable=True)
    official_profile_url = Column(String(500), nullable=True)
    official_member_name = Column(String(200), nullable=True)

    # Current membership status is checked against the serving-member
    # directory. Election winner fields are kept separately so a vacant seat
    # never incorrectly displays the former member as still serving.
    seat_status = Column(String(30), nullable=False, default="Serving")
    status_note = Column(Text, nullable=True)
    election_winner = Column(String(200), nullable=True)
    election_party = Column(String(80), nullable=True)
    election_result_url = Column(String(500), nullable=True)
    sourced = Column(Boolean, default=False)

    @property
    def is_vacant(self) -> bool:
        return not self.mla_name


class ImportantPerson(Base):
    """Admin-managed public contact attached to an MLA/constituency profile."""

    __tablename__ = "important_people"

    id = Column(Integer, primary_key=True, autoincrement=True)
    constituency_id = Column(
        Integer,
        ForeignKey("constituencies.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    name = Column(String(180), nullable=False)
    role = Column(String(180), nullable=True)
    phone = Column(String(80), nullable=True)
    email = Column(String(200), nullable=True)
    info = Column(Text, nullable=True)
    sort_order = Column(Integer, nullable=False, default=0)
    updated_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    constituency = relationship("Constituency", back_populates="important_people")


class ContentUpdate(Base):
    """Private audit trail for changes made through the admin console."""

    __tablename__ = "content_updates"

    id = Column(Integer, primary_key=True, autoincrement=True)
    target_type = Column(String(60), nullable=False, index=True)
    target_id = Column(String(80), nullable=False, index=True)
    target_label = Column(String(220), nullable=False)
    summary = Column(String(300), nullable=False)
    changes_json = Column(Text, nullable=False)
    updated_by = Column(String(200), nullable=False)
    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        index=True,
    )


class AdminAccount(Base):
    """Persistent single-owner account for the protected administration area."""

    __tablename__ = "admin_accounts"

    id = Column(Integer, primary_key=True, autoincrement=True)
    display_name = Column(String(120), nullable=False)
    email = Column(String(200), unique=True, nullable=False, index=True)
    password_salt = Column(String(64), nullable=False)
    password_hash = Column(String(128), nullable=False)
    token_version = Column(Integer, nullable=False, default=1)
    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )
    updated_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )


class RemovedContent(Base):
    """Reversible public-removal marker retained for audit and restoration."""

    __tablename__ = "removed_content"
    __table_args__ = (UniqueConstraint("target_type", "target_id", name="uq_removed_target"),)

    id = Column(Integer, primary_key=True, autoincrement=True)
    target_type = Column(String(60), nullable=False, index=True)
    target_id = Column(String(80), nullable=False, index=True)
    target_label = Column(String(220), nullable=False)
    snapshot_json = Column(Text, nullable=False)
    removed_by = Column(String(200), nullable=False)
    removed_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        index=True,
    )


class Ward(Base):
    """Local-body ward + councillor lookup — a separate dataset from MLA seats.

    Ships with one sample row. Plug in the full local-body election dataset
    when available; the API and frontend already support it.
    """

    __tablename__ = "wards"

    id = Column(Integer, primary_key=True, autoincrement=True)
    ward_number = Column(String(20), nullable=False, index=True)
    name = Column(String(150), nullable=True)
    local_body = Column(String(150), nullable=False)
    district = Column(String(100), nullable=False)

    councillor_name = Column(String(150), nullable=True)
    councillor_party = Column(String(50), nullable=True)


class InvestmentProject(Base):
    """Verified private investment or expansion announced for Tamil Nadu.

    Project rows describe investment activity, not live vacancies. Career paths
    are deliberately stored separately so the API never presents an inferred
    role as a company-advertised opening.
    """

    __tablename__ = "investment_projects"

    id = Column(Integer, primary_key=True, autoincrement=True)
    slug = Column(String(180), unique=True, nullable=False, index=True)
    company_name = Column(String(220), nullable=False, index=True)
    project_name = Column(String(260), nullable=False)
    sector = Column(String(120), nullable=False, index=True)
    sub_sector = Column(String(160), nullable=True)
    project_type = Column(String(80), nullable=False)
    status = Column(String(80), nullable=False, index=True)
    location_detail = Column(String(300), nullable=False)
    announcement_date = Column(String(20), nullable=False)
    expected_timeline = Column(String(160), nullable=True)
    investment_crore = Column(Float, nullable=True)
    investment_display = Column(String(100), nullable=True)
    projected_jobs = Column(Integer, nullable=True)
    jobs_scope = Column(String(120), nullable=True)
    project_summary = Column(Text, nullable=False)
    source_title = Column(String(300), nullable=False)
    source_url = Column(String(700), nullable=False)
    source_published_date = Column(String(20), nullable=True)
    source_type = Column(String(80), nullable=False, default="Company or government announcement")
    verified_as_of = Column(String(20), nullable=False)
    company_careers_url = Column(String(700), nullable=True)
    recruitment_note = Column(
        Text,
        nullable=False,
        default="Career paths are inferred from the project scope; check the official company careers page for live vacancies.",
    )
    is_recruitment_open = Column(Boolean, nullable=False, default=False)
    featured = Column(Boolean, nullable=False, default=False)

    districts = relationship(
        "District",
        secondary=project_districts,
        back_populates="investment_projects",
    )
    career_paths = relationship(
        "ProjectCareerPath",
        back_populates="project",
        cascade="all, delete-orphan",
        order_by="ProjectCareerPath.id",
    )


class CareerSpecialization(Base):
    """Reusable private-sector career specialization taxonomy."""

    __tablename__ = "career_specializations"

    id = Column(Integer, primary_key=True, autoincrement=True)
    slug = Column(String(120), unique=True, nullable=False, index=True)
    category = Column(String(120), nullable=False, index=True)
    name = Column(String(160), nullable=False, index=True)
    career_type = Column(String(80), nullable=False, index=True)
    typical_qualifications = Column(Text, nullable=False)
    core_skills = Column(Text, nullable=False)
    role_examples = Column(Text, nullable=False)
    sort_order = Column(Integer, nullable=False, default=0)

    project_paths = relationship(
        "ProjectCareerPath",
        back_populates="specialization",
        cascade="all, delete-orphan",
    )


class ProjectCareerPath(Base):
    """A transparent project-to-specialization mapping, not a vacancy row."""

    __tablename__ = "project_career_paths"

    id = Column(Integer, primary_key=True, autoincrement=True)
    project_id = Column(Integer, ForeignKey("investment_projects.id", ondelete="CASCADE"), nullable=False)
    specialization_id = Column(
        Integer,
        ForeignKey("career_specializations.id", ondelete="CASCADE"),
        nullable=False,
    )
    demand_level = Column(String(30), nullable=False, default="Relevant")
    relevance_note = Column(Text, nullable=True)

    project = relationship("InvestmentProject", back_populates="career_paths")
    specialization = relationship("CareerSpecialization", back_populates="project_paths")
