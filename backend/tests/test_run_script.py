"""Smoke and reference-integrity checks for the Windows launcher script."""

import subprocess
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
BAT_PATH = REPO_ROOT / "run-app.bat"


def test_run_app_bat_format_and_references():
    assert BAT_PATH.is_file(), "run-app.bat must exist at repository root."
    raw = BAT_PATH.read_bytes()
    assert not raw.startswith(b"\xef\xbb\xbf"), "Batch file must not contain a UTF-8 BOM."
    assert b"\r\n" in raw and raw.count(b"\n") == raw.count(
        b"\r\n"
    ), "run-app.bat must use CRLF line endings."

    content = raw.decode("ascii")
    assert "uvicorn app.main:app --host 127.0.0.1 --port 8000" in content
    assert "call npm.cmd run dev" in content
    assert (REPO_ROOT / "backend" / "app" / "main.py").is_file()
    assert (REPO_ROOT / "frontend" / "package.json").is_file()
    assert (REPO_ROOT / "docs" / "synthetic-data").is_dir()

    for script_name in (
        "seed_roles.py",
        "seed_catalog.py",
        "seed_inventory.py",
        "seed_demo_users.py",
        "import_synthetic_data.py",
    ):
        assert script_name in content
        assert (REPO_ROOT / "backend" / "scripts" / script_name).is_file()


def test_run_app_bat_cli_help_and_unknown_command():
    if sys.platform != "win32":
        return

    help_proc = subprocess.run(
        ["cmd.exe", "/c", str(BAT_PATH), "help"],
        cwd=str(REPO_ROOT),
        capture_output=True,
        text=True,
        check=False,
    )
    assert help_proc.returncode == 0
    for cmd_name in ("backend", "frontend", "setup", "setup-full", "status", "stop"):
        assert cmd_name in help_proc.stdout

    bad_proc = subprocess.run(
        ["cmd.exe", "/c", str(BAT_PATH), "unknown-subcommand"],
        cwd=str(REPO_ROOT),
        capture_output=True,
        text=True,
        check=False,
    )
    assert bad_proc.returncode != 0
    assert "Unknown command" in bad_proc.stdout


def test_gitattributes_enforces_crlf_for_batch_files():
    gitattributes = REPO_ROOT / ".gitattributes"
    assert gitattributes.is_file(), ".gitattributes must keep batch CRLF across OSes."
    lines = [line.strip() for line in gitattributes.read_text(encoding="utf-8").splitlines()]
    assert "*.bat text eol=crlf" in lines
    assert "*.cmd text eol=crlf" in lines
