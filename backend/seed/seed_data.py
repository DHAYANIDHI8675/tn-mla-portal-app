"""Seed the MySQL database with all 234 TN constituencies.

Usage (from backend/):
    python -m seed.seed_data

Reads the MLA, collector, investment-project and career-specialization JSON
files and loads them into the project tables.
Safe to re-run: it clears and re-inserts rather than appending duplicates.
"""
import json
import sys
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parent.parent))

from app.db.session import Base, SessionLocal, engine  # noqa: E402
from app.models import (  # noqa: E402
    CareerSpecialization,
    Constituency,
    District,
    InvestmentProject,
    ProjectCareerPath,
    Ward,
)

SEED_DIR = Path(__file__).resolve().parent


def load_json(name: str):
    with open(SEED_DIR / name, encoding="utf-8") as f:
        return json.load(f)


def run():
    districts_list = load_json("districts.json")
    seats = load_json("seats.json")
    extra = load_json("extra.json")
    specializations = load_json("career_specializations.json")
    investments = load_json("investment_projects.json")

    print(f"Loaded {len(districts_list)} districts, {len(seats)} seats, "
          f"{len(extra)} extended bio records, {len(specializations)} career "
          f"specializations and {len(investments)} private investment projects.")

    # This project is entirely seed-backed. Recreate the tables so a re-seed
    # also applies model changes (including the official contact columns)
    # instead of leaving an older MySQL schema behind.
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)

    db = SessionLocal()
    try:
        district_rows = {name: District(name=name) for name in districts_list}
        db.add_all(district_rows.values())
        db.flush()  # assigns IDs without committing

        for seat in seats:
            district = district_rows.get(seat["district"])
            if district is None:
                # Defensive fallback in case a seat references an unlisted district.
                district = District(name=seat["district"])
                db.add(district)
                db.flush()
                district_rows[seat["district"]] = district

            mla = seat.get("mla")
            party = seat.get("party")
            extra_fields = extra.get(str(seat["number"]), {})

            db.add(
                Constituency(
                    id=seat["number"],
                    name=seat["name"],
                    reservation=seat.get("reservation", "General"),
                    district_id=district.id,
                    # Use the exact serving-member name published by TNLA NeVA.
                    # The election-result spelling remains in election_winner.
                    mla_name=seat.get("official_member_name") or mla,
                    party=party,
                    dob=seat.get("official_dob") or extra_fields.get("dob"),
                    education=extra_fields.get("education"),
                    occupation=extra_fields.get("occupation"),
                    ministry=extra_fields.get("ministry"),
                    bio=extra_fields.get("bio"),
                    photo_url=seat.get("official_photo_url") or extra_fields.get("photo_url"),
                    verified_office_phone=seat.get("official_phone"),
                    verified_office_address=seat.get("official_contact_address"),
                    verified_source=seat.get("verified_source"),
                    verified_source_url=seat.get("official_profile_url"),
                    verified_as_of=seat.get("verified_as_of"),
                    official_email=seat.get("official_email"),
                    official_profile_url=seat.get("official_profile_url"),
                    official_member_name=seat.get("official_member_name"),
                    seat_status=seat.get("seat_status", "Serving" if mla else "Vacant"),
                    status_note=seat.get("status_note"),
                    election_winner=seat.get("election_winner"),
                    election_party=seat.get("election_party"),
                    election_result_url=seat.get("election_result_url"),
                    sourced=bool(extra_fields.get("sourced", False)),
                )
            )

        # One sample ward, ported from the static build's demo dataset.
        db.add(
            Ward(
                ward_number="1",
                name="Sample Ward",
                local_body="Chennai Corporation",
                district="Chennai",
                councillor_name="Sample Councillor Name",
                councillor_party="Independent",
            )
        )

        specialization_rows = {}
        for index, item in enumerate(specializations, start=1):
            row = CareerSpecialization(
                slug=item["slug"],
                category=item["category"],
                name=item["name"],
                career_type=item["career_type"],
                typical_qualifications=json.dumps(item["typical_qualifications"], ensure_ascii=False),
                core_skills=json.dumps(item["core_skills"], ensure_ascii=False),
                role_examples=json.dumps(item["role_examples"], ensure_ascii=False),
                sort_order=index,
            )
            db.add(row)
            specialization_rows[item["slug"]] = row
        db.flush()

        for item in investments:
            project = InvestmentProject(
                slug=item["slug"],
                company_name=item["company_name"],
                project_name=item["project_name"],
                sector=item["sector"],
                sub_sector=item.get("sub_sector"),
                project_type=item["project_type"],
                status=item["status"],
                location_detail=item["location_detail"],
                announcement_date=item["announcement_date"],
                expected_timeline=item.get("expected_timeline"),
                investment_crore=item.get("investment_crore"),
                investment_display=item.get("investment_display"),
                projected_jobs=item.get("projected_jobs"),
                jobs_scope=item.get("jobs_scope"),
                project_summary=item["project_summary"],
                source_title=item["source_title"],
                source_url=item["source_url"],
                source_published_date=item.get("source_published_date"),
                source_type=item.get("source_type", "Company or government announcement"),
                verified_as_of=item["verified_as_of"],
                company_careers_url=item.get("company_careers_url"),
                recruitment_note=(
                    "The roles below are career pathways inferred from this project's sector and "
                    "scope. They are not confirmed vacancies. Use the official careers link to "
                    "check current openings and eligibility."
                ),
                is_recruitment_open=False,
                featured=bool(item.get("featured", False)),
            )

            for district_name in item.get("districts", []):
                district = district_rows.get(district_name)
                if district is None:
                    raise ValueError(
                        f"Investment project {item['slug']} references unknown district {district_name}"
                    )
                project.districts.append(district)

            for path in item.get("career_paths", []):
                specialization = specialization_rows.get(path["slug"])
                if specialization is None:
                    raise ValueError(
                        f"Investment project {item['slug']} references unknown specialization "
                        f"{path['slug']}"
                    )
                project.career_paths.append(
                    ProjectCareerPath(
                        specialization=specialization,
                        demand_level=path.get("demand_level", "Relevant"),
                        relevance_note=path.get("relevance_note"),
                    )
                )
            db.add(project)

        db.commit()
        print(
            f"Seeded {len(district_rows)} districts, {len(seats)} constituencies, "
            f"{len(specializations)} specializations and {len(investments)} investments."
        )
    finally:
        db.close()


if __name__ == "__main__":
    run()
