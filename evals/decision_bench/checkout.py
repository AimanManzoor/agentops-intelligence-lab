"""Optional fresh reference checkouts. Never touches existing working trees."""

from pathlib import Path
import json
import subprocess
from run import HERE, REPOS

if __name__ == "__main__":
    folder = HERE / "reference"
    folder.mkdir(exist_ok=False)
    refs = json.loads((HERE / "sources.json").read_text())["commits"]
    for name in REPOS:
        repo = folder / name
        subprocess.run(
            [
                "git",
                "clone",
                "--no-checkout",
                f"https://github.com/AimanManzoor/{name}.git",
                str(repo),
            ],
            check=True,
        )
        subprocess.run(
            ["git", "-C", str(repo), "checkout", "--detach", refs[name]], check=True
        )
