# Rebuilds every generated image: tests, hero (AVIF + GIF), cards.
# Run from the repo root:  powershell -File scripts/build.ps1
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
foreach ($step in @('npm test', 'node src/hero/encode.mjs', 'node src/cards/render-cards.mjs')) {
  Write-Host "> $step"
  cmd /c $step
  if ($LASTEXITCODE -ne 0) { throw "failed: $step" }
}
