# Скриншот debug-сборки с инжектом gc_inject.js (золото / холод).
# Usage: .\shotgc.ps1 <gold|gold0|ice|none> "x,y,z,tx,ty,tz" out.png ['{"rough":0.24}'] [inject.js] [budgetMs]
param([string]$mode = 'gold', [string]$pos = '1.30,0.58,4.25,0,0.08,0', [string]$out = 'gc_shot.png', [string]$gp = '-', [string]$injName = 'gc_inject.js', [int]$budget = 14000)
$dir = 'C:\Users\afrion\AI_projects\ball_scratch'
$b = Join-Path $dir '_build'
$dbg = Join-Path $b 'debug.html'
# debug.html — производный файл: собираем по месту, если его нет (он не хранится в репозитории)
if (-not (Test-Path $dbg)) { node (Join-Path $b 'build.js') '--debug' | Out-Null }
if (-not (Test-Path $dbg)) { "MISSING $dbg"; exit 1 }
$src = Get-Content $dbg -Raw -Encoding UTF8
$inj = Get-Content (Join-Path $b $injName) -Raw -Encoding UTF8
$inj = $inj.Replace('__MODE__', $mode).Replace('__POS__', $pos).Replace('__GP__', $gp)
$html = $src.Replace('</body>', "<script>`n$inj`n</script>`n</body>")
$tmp = Join-Path $b "_gc_${mode}_${out}"
$tmp = $tmp -replace '\.png$', '.html'
Set-Content -Path $tmp -Value $html -Encoding UTF8
$outFull = Join-Path $b $out
Remove-Item $outFull -ErrorAction SilentlyContinue
$chrome = "C:\Program Files\Google\Chrome\Application\chrome.exe"
& $chrome --headless=new --disable-gpu --user-data-dir="$env:TEMP\scratch_shot" --hide-scrollbars --window-size=1280,800 `
  --allow-file-access-from-files --virtual-time-budget=$budget --screenshot="$outFull" "file:///$($tmp -replace '\\','/')" 2>$null | Out-Null
if (Test-Path $outFull) { "OK $mode -> $outFull" } else { "FAIL $mode" }
