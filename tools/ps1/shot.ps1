# Скриншот вида игры в headless Chrome.
# Использование: pwsh tools/ps1/shot.ps1 front|side|back|close|left|top|bottom|under|playA|playB [camDist] [inject]
param([string]$view = 'front', [double]$camDist = 3.2, [string]$inject = 'shot_inject.js')
. (Join-Path $PSScriptRoot '_common.ps1')
node (Join-Path $TOOLS 'build.js') --debug | Out-Null
$src = Get-Content (Join-Path $DIST 'debug.html') -Raw -Encoding UTF8
$inj = Get-Content (Resolve-Inject $inject) -Raw -Encoding UTF8
$pos = switch ($view) {
  'front' { "0,0.15,$camDist" }
  'side'  { "$camDist,0.15,0" }
  'back'  { "0,0.15,-$camDist" }
  'left'  { "-$camDist,0.15,0" }
  'close' { "0,0.2,1.9" }
  'top'   { "0,$camDist,0.001" }
  'bottom' { "0,-$($camDist * 0.94),$($camDist * 0.34)" }
  'under'  { "0,-$($camDist * 0.997),$($camDist * 0.078)" }
  'playA' { "0,0.05,3.0,0,-0.10,0" }
  'playB' { "0,0.05,2.6,0,-0.15,0" }
  default { "0,0.15,$camDist" }
}
$inj = $inj.Replace('__POS__', $pos)
$tag = ($inject -replace '\.js$', '')
$html = $src.Replace('</body>', "<script>`n$inj`n</script>`n</body>")
$tmp = Join-Path $DIST "_shot_${view}_${tag}.html"
Ensure-Dist
Set-Content -Path $tmp -Value $html -Encoding UTF8
$out = Join-Path $DIST "shot_${view}_${tag}.png"
Remove-Item $out -ErrorAction SilentlyContinue
# stderr Chrome («N bytes written») — не ошибка: в 5.1 он роняет код возврата
$ErrorActionPreference = 'SilentlyContinue'
& (Get-ChromePath) --headless=new --disable-gpu --user-data-dir="$env:TEMP\s3d_shot" --hide-scrollbars --window-size=1280,800 `
  --allow-file-access-from-files `
  --virtual-time-budget=25000 --screenshot="$out" (FileUrl $tmp) 2>&1 | Out-Null
$ErrorActionPreference = 'Continue'
Remove-Item $tmp -Force
if (Test-Path $out) { "OK $view ($inject) -> $out" } else { "FAIL $view" }
