import json
from functools import lru_cache
from pathlib import Path


COLLECTORS_FILE = Path(__file__).resolve().parents[1] / "seed" / "collectors.json"


@lru_cache(maxsize=1)
def get_collectors() -> tuple[dict, ...]:
    """Load the verified district collector directory bundled with the app."""
    with COLLECTORS_FILE.open(encoding="utf-8") as source:
        return tuple(json.load(source))


def get_collector_by_district(district_name: str | None) -> dict | None:
    if not district_name:
        return None

    wanted = district_name.strip().casefold()
    return next(
        (collector for collector in get_collectors() if collector["district"].casefold() == wanted),
        None,
    )
