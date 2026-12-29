"""Build once if needed and start the local dashboard in the current environment."""

import os
import subprocess
import sys
import threading
import webbrowser
from pathlib import Path
from shutil import which


def main():
    root = Path(__file__).resolve().parent
    os.chdir(root)
    if not (root / "web/dist/index.html").is_file():
        npm = which("npm")
        if not npm:
            sys.exit("Install Node.js 24 and npm, then run this command again.")
        subprocess.run([npm, "ci", "--no-audit", "--no-fund"], check=True, cwd="web")
        subprocess.run([npm, "run", "build"], check=True, cwd="web")
    try:
        import uvicorn
    except ImportError:
        sys.exit("Run python -m pip install -r requirements.txt first.")
    if not which("tesseract"):
        print("Photo OCR is off. Install Tesseract or use the text input.")
    if "--no-browser" not in sys.argv:
        threading.Timer(2, lambda: webbrowser.open("http://127.0.0.1:8000")).start()
    uvicorn.run("backend.main:app", host="127.0.0.1", port=8000)


if __name__ == "__main__":
    main()
