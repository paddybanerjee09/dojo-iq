$ErrorActionPreference = "Stop"
Push-Location $PSScriptRoot
try {
    if (-not (Test-Path .venv/Scripts/python.exe)) {
        uv venv --python 3.13 .venv
        if ($LASTEXITCODE) { throw "Python setup failed." }
    }
    uv pip sync --python .venv/Scripts/python.exe requirements.txt
    if ($LASTEXITCODE) { throw "Worker dependency installation failed." }
    & .venv/Scripts/python.exe bootstrap.py
    if ($LASTEXITCODE) { throw "Model installation failed." }
    & .venv/Scripts/python.exe smoke.py --health
    if ($LASTEXITCODE) { throw "Inference smoke check failed." }
} finally {
    Pop-Location
}
