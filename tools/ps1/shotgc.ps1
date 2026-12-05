# Скриншот debug-сборки с инжектом gc_inject.js (события).
# Использование: pwsh tools/ps1/shotgc.ps1 <gold|gold0|ice|igor|mex|quake|jew|rus|neg|chn|none> "x,y,z,tx,ty,tz" out.png ['{"rough":0.24}'] [inject.js] [budgetMs]
param([string]$mode = 'gold', [string]$pos = '1.30,0.58,4.25,0,0.08,0', [string]$out = 'gc_shot.png',
      [string]$gp = '-', [string]$injName = 'gc_inject.js', [int]$budget = 14000)
. (Join-Path $PSScriptRoot '_common.ps1')
Ensure-Dist
$dbg = Join-Path $DIST 'debug.html'
# debug.html — производный файл: собираем на месте, он не хранится в репозитории
if (-not (Test-Path $dbg)) { node (Join-Path $TOOLS 'build.js') '--debug' | Out-Null }
if (-not (Test-Path $dbg)) { "MISSING $dbg"; exit 1 }
$src = Get-Content $dbg -Raw -Encoding UTF8
$inj = Get-Content (Resolve-Inject $injName) -Raw -Encoding UTF8
$inj = $inj.Replace('__MODE__', $mode).Replace('__POS__', $pos).Replace('__GP__', $gp)
$html = $src.Replace('</body>', "<script>`n$inj`n</script>`n</body>")
$tmp = (Join-Path $DIST "_gc_${mode}_${out}") -replace '\.png$', '.html'
Set-Content -Path $tmp -Value $html -Encoding UTF8
$outFull = Join-Path $DIST $out
Remove-Item $outFull -ErrorAction SilentlyContinue
# stderr Chrome («N bytes written») — не ошибка: в 5.1 он роняет код возврата
$ErrorActionPreference = 'SilentlyContinue'
& (Get-ChromePath) --headless=new --disable-gpu --user-data-dir="$env:TEMP\s3d_shot" --hide-scrollbars --window-size=1280,800 `
  --allow-file-access-from-files --virtual-time-budget=$budget --screenshot="$outFull" (FileUrl $tmp) 2>&1 | Out-Null
$ErrorActionPreference = 'Continue'
Remove-Item $tmp -Force
if (Test-Path $outFull) { "OK $mode -> $outFull" } else { "FAIL $mode" }
