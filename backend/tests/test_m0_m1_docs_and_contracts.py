"""Verification tests for M0/M1 deliverables (T-002, T-004, T-011, T-012, T-013).

Ensures that:
- docs/api/openapi.json matches the live FastAPI OpenAPI schema with zero drift (Rule 50).
- docs/design/ER_AND_DATA_DICTIONARY.md documents every ORM table and every column.
- M0/M1 requirement, user-story, API, and diagram docs preserve canonical roles, state machines,
  and honesty/sponsor-placeholder rules (rules.md section 12).
"""

import json
import re
from pathlib import Path

import app.ai.models  # noqa: F401
import app.audit.models  # noqa: F401
import app.auth.models  # noqa: F401
import app.catalog.models  # noqa: F401
import app.inventory.models  # noqa: F401
import app.orders.models  # noqa: F401
import app.procurement.models  # noqa: F401
import app.production.models  # noqa: F401
import app.traceability.models  # noqa: F401
from app.core.db import Base
from app.main import app

REPO_ROOT = Path(__file__).resolve().parents[2]


def test_openapi_json_matches_live_fastapi_app() -> None:
    """Published docs/api/openapi.json must stay strictly synchronized with FastAPI."""
    openapi_path = REPO_ROOT / "docs" / "api" / "openapi.json"
    assert openapi_path.exists(), "docs/api/openapi.json is missing."

    published = json.loads(openapi_path.read_text(encoding="utf-8"))
    live = app.openapi()

    assert published["openapi"] == live["openapi"]
    assert published["info"] == live["info"]
    assert set(published["paths"].keys()) == set(live["paths"].keys())

    for path, methods in live["paths"].items():
        assert set(published["paths"][path].keys()) == set(methods.keys())
        for method, operation in methods.items():
            if method not in {"get", "post", "put", "patch", "delete"}:
                continue
            assert published["paths"][path][method] == operation

    assert set(published["components"]["schemas"].keys()) == set(
        live["components"]["schemas"].keys()
    )


def test_openapi_covers_core_contract_domains_and_response_schemas() -> None:
    """OpenAPI must cover auth, products, orders, inventory, and define 2xx schemas (Rule 50)."""
    openapi_path = REPO_ROOT / "docs" / "api" / "openapi.json"
    spec = json.loads(openapi_path.read_text(encoding="utf-8"))
    paths = spec["paths"]

    required_prefixes = (
        "/health",
        "/api/v1/auth/login",
        "/api/v1/auth/register",
        "/api/v1/products",
        "/api/v1/categories",
        "/api/v1/orders",
        "/api/v1/inventory",
    )
    for prefix in required_prefixes:
        assert prefix in paths, f"Expected contract path missing: {prefix}"

    missing_response_schemas: list[str] = []
    for path, methods in paths.items():
        for method, op in methods.items():
            if method not in {"get", "post", "put", "patch", "delete"}:
                continue
            responses = op.get("responses", {})
            ok_codes = [code for code in responses if code.startswith("2")]
            if not any("content" in responses[code] for code in ok_codes):
                missing_response_schemas.append(f"{method.upper()} {path}")

    assert not missing_response_schemas, f"Missing 2xx schemas: {missing_response_schemas}"


def test_er_data_dictionary_covers_all_tables_and_columns() -> None:
    """ER & Data Dictionary must document all 34 ORM tables + alembic_version and all columns."""
    dd_path = REPO_ROOT / "docs" / "design" / "ER_AND_DATA_DICTIONARY.md"
    assert dd_path.exists(), "docs/design/ER_AND_DATA_DICTIONARY.md is missing."
    content = dd_path.read_text(encoding="utf-8")

    section_pattern = re.compile(r"^#### `([a-z0-9_]+)`\s*$", re.MULTILINE)
    sections = list(section_pattern.finditer(content))
    documented_tables = {m.group(1) for m in sections}

    expected_tables = set(Base.metadata.tables.keys()) | {"alembic_version"}
    assert expected_tables == documented_tables

    # Check every column of every ORM table appears inside its dedicated section
    for idx, match in enumerate(sections):
        table_name = match.group(1)
        start = match.end()
        end = sections[idx + 1].start() if idx + 1 < len(sections) else len(content)
        section_body = content[start:end]
        if table_name == "alembic_version":
            assert "`version_num`" in section_body
            continue
        for col in Base.metadata.tables[table_name].columns:
            assert (
                f"`{col.name}`" in section_body
            ), f"Column '{table_name}.{col.name}' missing from Data Dictionary section."


def test_m0_m1_docs_exist_with_canonical_roles_and_honesty_disclaimers() -> None:
    """M0/M1 documents exist and adhere to canonical roles, state machines, and Rules §12."""
    prd = (REPO_ROOT / "docs" / "requirements" / "PRD.md").read_text(encoding="utf-8")
    srs = (REPO_ROOT / "docs" / "requirements" / "SRS.md").read_text(encoding="utf-8")
    stories = (REPO_ROOT / "docs" / "requirements" / "USER_STORIES_AND_BACKLOG.md").read_text(
        encoding="utf-8"
    )
    api_doc = (REPO_ROOT / "docs" / "api" / "API_CONTRACT.md").read_text(encoding="utf-8")
    arch_dfd = (REPO_ROOT / "docs" / "diagrams" / "ARCHITECTURE_AND_DFD.md").read_text(
        encoding="utf-8"
    )

    for text in (prd, srs, stories, api_doc, arch_dfd):
        assert len(text.strip()) > 500

    # All 6 canonical roles present
    for role in ("owner", "factory", "warehouse", "distributor", "dealer", "consumer"):
        assert role in prd
        assert role in srs
        assert role in stories

    # Business invariants B1-B12 referenced in PRD and SRS
    for inv_num in range(1, 13):
        assert f"B{inv_num}" in prd
        assert f"B{inv_num}" in srs

    # Sponsor-placeholder honesty (no invented limits)
    assert "to be confirmed with sponsor" in prd.lower()
    assert "is_placeholder" in srs

    # DFD 0, DFD 1, Use-Case, and State diagrams present
    assert "Level 0" in arch_dfd
    assert "Level 1" in arch_dfd
    assert "Use-Case" in arch_dfd
    assert "stateDiagram-v2" in arch_dfd
    assert "erDiagram" in (REPO_ROOT / "docs" / "design" / "ER_AND_DATA_DICTIONARY.md").read_text(
        encoding="utf-8"
    )
