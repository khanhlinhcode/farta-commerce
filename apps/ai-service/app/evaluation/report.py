"""Identity shared by every offline evaluation report."""

import subprocess


def commit_id() -> str:
    """Short commit of the evaluated tree; "-dirty" marks uncommitted changes."""
    try:
        return subprocess.run(
            ["git", "describe", "--always", "--dirty"],  # noqa: S607
            capture_output=True,
            check=True,
            text=True,
            timeout=5,
        ).stdout.strip()
    except (OSError, subprocess.SubprocessError):
        return "unknown"


def fraction(results: list[bool]) -> dict[str, int]:
    return {"numerator": sum(results), "denominator": len(results)}
