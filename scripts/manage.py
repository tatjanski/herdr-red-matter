#!/usr/bin/env python3
"""Install or remove only files owned by RED MATTER. Python is installer-only."""

import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
FILES = [Path(name) for name in (
    "layouts/red-matter.json",
    "mods/red-matter/main.js",
    "mods/red-matter/mod.json",
    "mods/red-matter/grain.svg",
    "mods/red-matter/preview.svg",
)] + sorted(p.relative_to(ROOT) for p in (ROOT / "mods/red-matter/assets").rglob("*.png"))
MARKER = Path("mods/red-matter/.red-matter-install.json")


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def remove_empty_directories(home, paths):
    parents = {parent for rel in paths for parent in (home / rel).parents if parent != home and home in parent.parents}
    for parent in sorted(parents, key=lambda p: len(p.parts), reverse=True):
        try:
            parent.rmdir()
        except OSError:
            pass


def main():
    if len(sys.argv) not in (2, 3) or sys.argv[1] not in ("install", "uninstall"):
        raise SystemExit("usage: manage.py install|uninstall [HERDR_APP_HOME]")
    action = sys.argv[1]
    home = Path(sys.argv[2] if len(sys.argv) == 3 else os.environ.get("HERDR_APP_HOME", "~/.config/herdr-app")).expanduser().resolve()
    marker = home / MARKER
    previous = json.loads(marker.read_text()) if marker.exists() else None
    expected = previous.get("files", {}) if isinstance(previous, dict) and previous.get("package") == "RED MATTER" else {}

    if action == "install":
        if not (home / "AGENTS.md").is_file():
            raise SystemExit(f"Herdr home is not initialized: {home}")
        conflicts = []
        stale = set(expected) - {rel.as_posix() for rel in FILES}
        for rel in FILES:
            dest = home / rel
            if dest.exists() and digest(dest) != expected.get(rel.as_posix()):
                conflicts.append(str(dest))
        for rel in stale:
            dest = home / rel
            if dest.exists() and digest(dest) != expected[rel]:
                conflicts.append(str(dest))
        if marker.exists() and not expected:
            conflicts.append(str(marker))
        if conflicts:
            raise SystemExit("Refusing to overwrite changed or unrelated files:\n" + "\n".join(conflicts))
        for rel in stale:
            (home / rel).unlink(missing_ok=True)
        remove_empty_directories(home, [Path(rel) for rel in stale])
        for rel in FILES:
            dest = home / rel
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(ROOT / rel, dest)
        manifest = {"package": "RED MATTER", "files": {rel.as_posix(): digest(home / rel) for rel in FILES}}
        marker.write_text(json.dumps(manifest, indent=2) + "\n")
        print(f"Installed RED MATTER in {home}")
        print("Switch layout with: herdr-app do layout.switch --name red-matter")
    else:
        if not expected:
            raise SystemExit(f"No RED MATTER installation marker at {marker}")
        try:
            status = subprocess.run(["herdr-app", "status"], capture_output=True, text=True,
                                    env={**os.environ, "HERDR_APP_HOME": str(home)}, check=False)
            active = status.returncode == 0 and json.loads(status.stdout).get("layout") == "red-matter"
        except (OSError, ValueError):
            active = False
        if active:
            raise SystemExit("RED MATTER is active. Switch to another layout before uninstalling.")
        changed = [rel for rel, sha in expected.items() if (home / rel).exists() and digest(home / rel) != sha]
        if changed:
            raise SystemExit("Refusing to delete modified files:\n" + "\n".join(changed))
        for rel in expected:
            (home / rel).unlink(missing_ok=True)
        marker.unlink()
        remove_empty_directories(home, [Path(rel) for rel in expected] + [MARKER])
        print(f"Uninstalled RED MATTER files from {home}; settings and other files remain.")


if __name__ == "__main__":
    main()
