# Deploy the Quant Desk backend to Railway.
#
# Prereqs:
#   1. A Railway project token (Project -> Settings -> Tokens).
#   2. $env:RAILWAY_TOKEN set to that token.
#   3. The backend service already exists and has its variables set.
#
# Usage:
#   $env:RAILWAY_TOKEN = 'rlwy_proj_...'
#   powershell -ExecutionPolicy Bypass -File .\deploy_railway.ps1
#
# The full setup, including region and environment variables, is documented in
# RAILWAY.md. Do not set RAILWAY_API_TOKEN at the same time as RAILWAY_TOKEN.

param(
    [string]$Service = "backend"
)

$ErrorActionPreference = "Stop"
Set-Location -LiteralPath $PSScriptRoot

if (-not $env:RAILWAY_TOKEN) {
    Write-Error "RAILWAY_TOKEN is not set. Create a project token in Railway and set it first."
}

if ($env:RAILWAY_API_TOKEN) {
    Write-Error "Unset RAILWAY_API_TOKEN. The CLI accepts only one token variable at a time."
}

Write-Host "Deploying $Service from $PSScriptRoot ..." -ForegroundColor Cyan
railway up --service $Service --detach --json

if ($LASTEXITCODE -ne 0) {
    Write-Error "Railway deploy failed (exit $LASTEXITCODE)."
}

Write-Host "`nDeployment queued. Watch it with: railway logs --service $Service" -ForegroundColor Green
Write-Host "Health check: https://quantdeskterminal.com/api/health" -ForegroundColor DarkGray
