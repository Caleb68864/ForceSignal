#!/usr/bin/env python3
"""One test entry point for the Luna runner and for the agents.

    run-tests.py                          complete suite: web (tsc, eslint, vitest) then .NET
    run-tests.py PATH [PATH ...]          focused run; PATH is relative to the repository root

Web paths start with `src/ForceSignal.Web/` and name vitest test files or directories.
They run `npm test` in the web project with the paths handed to vitest; `npm test` is
`tsc --noEmit && eslint . && vitest run`, so a focused web run also type-checks and lints
the whole web project, which is what the complete suite does too.
.NET paths start with `tests/` and name a test project directory or any file inside one;
the whole project runs (`dotnet test` cannot select by file).

Exit status is 0 only when every part passed. Every part runs even if an earlier one failed.
"""
from __future__ import annotations

import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
WEB = REPO / "src" / "ForceSignal.Web"


def run(command: list[str], cwd: Path) -> int:
    print(f"$ ({cwd.relative_to(REPO) if cwd != REPO else '.'}) {' '.join(command)}", flush=True)
    return subprocess.run(command, cwd=cwd).returncode


def main(argv: list[str]) -> int:
    results: list[int] = []
    if not argv:
        results.append(run(["npm", "test"], WEB))
        results.append(run(["dotnet", "test", "ForceSignal.slnx", "--nologo"], REPO))
        return 0 if not any(results) else 1

    web_prefix = "src/ForceSignal.Web/"
    web_paths = [arg[len(web_prefix):] for arg in argv if arg.startswith(web_prefix)]
    projects = sorted({"/".join(arg.split("/")[:2]) for arg in argv if arg.startswith("tests/")})
    unknown = [arg for arg in argv if not arg.startswith(web_prefix) and not arg.startswith("tests/")]
    if unknown:
        print(f"run-tests.py: not a web or .NET test path: {' '.join(unknown)}", file=sys.stderr)
        return 2
    if web_paths:
        results.append(run(["npm", "test", "--", *web_paths], WEB))
    for project in projects:
        if not (REPO / project).is_dir():
            print(f"run-tests.py: no such test project: {project}", file=sys.stderr)
            results.append(2)
            continue
        results.append(run(["dotnet", "test", project, "--nologo"], REPO))
    return 0 if not any(results) else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
