@echo off
setlocal
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  py -3.12 -m venv .venv || goto fail
)
".venv\Scripts\python.exe" -m pip install -r requirements.txt || goto fail
".venv\Scripts\python.exe" start.py || goto fail
exit /b 0

:fail
echo Check that Python 3.12 is installed. See README.md for setup.
pause
exit /b 1
