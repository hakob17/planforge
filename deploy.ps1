# deploy.ps1
# Script to deploy PlanForge backend and frontend to Railway using a token

param (
    [string]$Token = $env:RAILWAY_TOKEN,
    [string]$OpenAiKey = $env:OPENAI_API_KEY
)

# Clear error preference to continue on non-breaking command logs
$ErrorActionPreference = "Continue"

# 1. Check for token
if (-not $Token) {
    Write-Host "No Railway token provided." -ForegroundColor Yellow
    Write-Host "Please generate a Railway Personal Access Token or Project Token from your Railway Settings."
    $Token = Read-Host "Enter your Railway Token"
}

if (-not $Token) {
    Write-Error "Railway token is required for non-interactive deployment. Exiting."
    exit 1
}

# Set environment variable for the process session
$env:RAILWAY_TOKEN = $Token

# 2. Check OpenAI Key
if ($OpenAiKey) {
    Write-Host "Setting OPENAI_API_KEY..." -ForegroundColor Green
    $env:OPENAI_API_KEY = $OpenAiKey
}

Write-Host "Starting PlanForge deployment to Railway..." -ForegroundColor Cyan

# Link to project (project ID: 61250b2e-42b9-4e39-938e-587bd6e3deb7)
Write-Host "Linking project..." -ForegroundColor Gray
railway link --project 61250b2e-42b9-4e39-938e-587bd6e3deb7

# Provision Postgres database if it doesn't exist
Write-Host "Ensuring database service is added..." -ForegroundColor Gray
railway add -d postgres

# Set OpenAI key in Railway if provided
if ($OpenAiKey) {
    Write-Host "Uploading OpenAI credentials..." -ForegroundColor Gray
    railway variables set OPENAI_API_KEY=$OpenAiKey
}

# 3. Deploy API Backend
Write-Host "Deploying Backend (planforge-api)..." -ForegroundColor Cyan
Set-Location planforge-api
railway up --service planforge-api
Set-Location ..

# 4. Deploy UI Frontend
Write-Host "Deploying Frontend (planforge-ui)..." -ForegroundColor Cyan
Set-Location planforge-ui
railway up --service planforge-ui
Set-Location ..

Write-Host "Deployment process finished!" -ForegroundColor Green
