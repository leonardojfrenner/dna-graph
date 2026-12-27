param(
    [switch]$SkipFrontend,
    [switch]$SkipSidecar
)

$ErrorActionPreference = "Stop"
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
$ApiDir = Join-Path $RepoRoot "api"
$FrontendDir = Join-Path $RepoRoot "frontend"
$ExtDir = Join-Path $RepoRoot "vscode-extension"
$SidecarOutDir = Join-Path $ExtDir "bin\win32-x64"
$PyBuildWorkDir = Join-Path $ApiDir ".pyinstaller-build"

Write-Host "=== DNA Graph — Build Autocontido VSIX (win32-x64) ===" -ForegroundColor Cyan

if (-not $SkipFrontend) {
    Write-Host "`n[1/4] Compilando frontend (Vite)..." -ForegroundColor Yellow
    Push-Location $FrontendDir
    try {
        npm run build
        if ($LASTEXITCODE -ne 0) { throw "Falha no build do frontend." }
    } finally {
        Pop-Location
    }
}

if (-not $SkipSidecar) {
    Write-Host "`n[2/4] Empacotando motor backend Python (PyInstaller --onedir)..." -ForegroundColor Yellow
    if (Test-Path $SidecarOutDir) { Remove-Item -Recurse -Force $SidecarOutDir }
    if (Test-Path $PyBuildWorkDir) { Remove-Item -Recurse -Force $PyBuildWorkDir }
    New-Item -ItemType Directory -Force -Path $SidecarOutDir | Out-Null

    Push-Location $ApiDir
    try {
        python -m PyInstaller `
            --noconfirm `
            --clean `
            --onedir `
            --name dna-graph-engine `
            --distpath $SidecarOutDir `
            --workpath $PyBuildWorkDir `
            --specpath $PyBuildWorkDir `
            --add-data "$ApiDir\app\config;app/config" `
            --add-data "$ApiDir\app\profiles;app/profiles" `
            --hidden-import uvicorn.logging `
            --hidden-import uvicorn.loops `
            --hidden-import uvicorn.loops.auto `
            --hidden-import uvicorn.protocols `
            --hidden-import uvicorn.protocols.http `
            --hidden-import uvicorn.protocols.http.auto `
            --hidden-import uvicorn.protocols.websockets `
            --hidden-import uvicorn.protocols.websockets.auto `
            --hidden-import uvicorn.lifespan `
            --hidden-import uvicorn.lifespan.on `
            --exclude-module torch `
            --exclude-module torchvision `
            --exclude-module torchaudio `
            --exclude-module scipy `
            --exclude-module numpy `
            --exclude-module pandas `
            --exclude-module matplotlib `
            --exclude-module sklearn `
            --exclude-module sympy `
            --exclude-module cv2 `
            --exclude-module PIL `
            --exclude-module tkinter `
            --exclude-module IPython `
            --exclude-module jupyter `
            --exclude-module notebook `
            --exclude-module pytest `
            --exclude-module playwright `
            --exclude-module transformers `
            --exclude-module langchain `
            --exclude-module langsmith `
            --exclude-module numba `
            --exclude-module llvmlite `
            engine_entry.py

        if ($LASTEXITCODE -ne 0) { throw "Falha no PyInstaller." }
    } finally {
        Pop-Location
        if (Test-Path $PyBuildWorkDir) { Remove-Item -Recurse -Force $PyBuildWorkDir }
    }
}

Write-Host "`n[3/4] Compilando extensao TypeScript e sincronizando media..." -ForegroundColor Yellow
Push-Location $ExtDir
try {
    npm run typecheck
    if ($LASTEXITCODE -ne 0) { throw "Falha no typecheck." }

    npm run build
    if ($LASTEXITCODE -ne 0) { throw "Falha no build da extensao." }

    Write-Host "`n[4/4] Gerando pacote .vsix (win32-x64)..." -ForegroundColor Yellow
    npm run package:win32-x64
    if ($LASTEXITCODE -ne 0) { throw "Falha no vsce package." }
} finally {
    Pop-Location
}

$vsix = Get-ChildItem -Path $ExtDir -Filter "*.vsix" | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if ($vsix) {
    $sizeMb = [math]::Round($vsix.Length / 1MB, 2)
    Write-Host "`n=== VSIX GERADO COM SUCESSO ===" -ForegroundColor Green
    Write-Host "Arquivo: $($vsix.FullName) ($sizeMb MB)" -ForegroundColor Green
    Write-Host "Para instalar no VS Code: code --install-extension `"$($vsix.FullName)`"" -ForegroundColor Cyan
}
