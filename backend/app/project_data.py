import json
from functools import lru_cache
from pathlib import Path


PROJECTS_FILE = Path(__file__).resolve().parents[1] / "seed" / "projects.json"


@lru_cache(maxsize=1)
def get_projects() -> tuple[dict, ...]:
    """Load the district-wise upcoming projects dataset bundled with the app.

    Ships with sample/placeholder entries (see `is_sample_data`) so the
    Career → IT / Non-IT project layout can be built and demoed before real,
    verified project data is sourced. Replace seed/projects.json with
    verified records when available; the schema is unchanged.
    """
    with PROJECTS_FILE.open(encoding="utf-8") as source:
        return tuple(json.load(source))


def get_projects_by_district(district_name: str | None) -> tuple[dict, ...]:
    if not district_name:
        return get_projects()

    wanted = district_name.strip().casefold()
    return tuple(
        project for project in get_projects() if project["district"].casefold() == wanted
    )
