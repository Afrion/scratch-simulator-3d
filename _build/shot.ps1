# Screenshots of the game view via headless Chrome (ASCII-only script body).
# Usage: .\shot.ps1 front|side|back|close|left|top [distance] [injectFile]
param([string]$view = 'front', [double]$dist = 3.2, [string]$inject = 'shot_inject.js')
$dir = 'C:\Users\afrion\AI_projects\ball_scratch'
$b = Join-Path $dir '_build'
node (Join-Path $b 'build.js') --debug | Out-Null
$src = Get-Content (Join-Path $b 'debug.html') -Raw -Encoding UTF8
$inj = Get-Content (Join-Path $b $inject) -Raw -Encoding UTF8
$pos = switch ($view) {
  'front' { "0,0.15,$dist" }
  'side'  { "$dist,0.15,0" }
  'back'  { "0,0.15,-$dist" }
  'left'  { "-$dist,0.15,0" }
  'close' { "0,0.2,1.9" }
  'top'   { "0,$dist,0.001" }
  'bottom' { "0,-$($dist * 0.94),$($dist * 0.34)" }
  'under'  { "0,-$($dist * 0.997),$($dist * 0.078)" }
  'playA' { "0,0.05,3.0,0,-0.10,0" }
  'playB' { "0,0.05,2.6,0,-0.15,0" }
  default { "0,0.15,$dist" }
}
$inj = $inj.Replace('__POS__', $pos)
$tag = ($inject -replace '\.js$', '')
$html = $src.Replace('</body>', "<script>`n$inj`n</script>`n</body>")
$tmp = Join-Path $b "_shot_${view}_${tag}.html"
Set-Content -Path $tmp -Value $html -Encoding UTF8
$out = Join-Path $b "shot_${view}_${tag}.png"
Remove-Item $out -ErrorAction SilentlyContinue
$chrome = "C:\Program Files\Google\Chrome\Application\chrome.exe"
& $chrome --headless=new --disable-gpu --user-data-dir="$env:TEMP\scratch_shot" --hide-scrollbars --window-size=1280,800 `
  --allow-file-access-from-files `
  --virtual-time-budget=25000 --screenshot="$out" "file:///$($tmp -replace '\\','/')" 2>$null | Out-Null
if (Test-Path $out) { "OK $view ($inject) -> $out" } else { "FAIL $view" }
