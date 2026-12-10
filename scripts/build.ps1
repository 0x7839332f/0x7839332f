# Rebuilds every generated image, stamps README image URLs with content versions, then runs the tests.
# Run from anywhere:  powershell -File scripts/build.ps1
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
foreach ($step in @('node src/hero/encode.mjs', 'node src/cards/render-cards.mjs', 'node src/readme/stamp.mjs', 'npm test')) {
  Write-Host "> $step"
  cmd /c $step
  if ($LASTEXITCODE -ne 0) { throw "failed: $step" }
}
