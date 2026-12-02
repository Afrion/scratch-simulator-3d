# Скриншот любого html с произвольным инжектом (для релизной сборки без __DBG).
# Usage: .\shotany.ps1 <htmlFile от корня проекта или _build> <inject в _build> <"x,y,z[,tx,ty,tz]"> <out.png> [$gt]
# $gt ('off'|'on') подставляется в инжекты золотого яичка как __GT__.
param([string]$htmlFile = 'index.html', [string]$inject = 'release_inject.js',
      [string]$pos = '0,0.15,3.0', [string]$out = 'shot_any.png', [string]$gt = 'off')
$dir = 'C:\Users\afrion\AI_projects\ball_scratch'
$b = Join-Path $dir '_build'
$srcPath = if ([IO.Path]::IsPathRooted($htmlFile)) { $htmlFile } elseif (Test-Path (Join-Path $dir $htmlFile)) { Join-Path $dir $htmlFile } else { Join-Path $b $htmlFile }
$src = Get-Content $srcPath -Raw -Encoding UTF8
$inj = Get-Content (Join-Path $b $inject) -Raw -Encoding UTF8
$inj = $inj.Replace('__POS__', $pos)
$inj = $inj.Replace('__GT__', $gt)
$html = $src.Replace('</body>', "<script>`n$inj`n</script>`n</body>")
$tag = [IO.Path]::GetFileNameWithoutExtension($inject)
$tmp = Join-Path $b "_any_${tag}_$([IO.Path]::GetFileNameWithoutExtension($out)).html"
Set-Content -Path $tmp -Value $html -Encoding UTF8
$outFull = Join-Path $b $out
Remove-Item $outFull -ErrorAction SilentlyContinue
$chrome = "C:\Program Files\Google\Chrome\Application\chrome.exe"
& $chrome --headless=new --disable-gpu --user-data-dir="$env:TEMP\scratch_shot" --hide-scrollbars --window-size=1280,800 `
  --allow-file-access-from-files `
  --virtual-time-budget=20000 --screenshot="$outFull" "file:///$($tmp -replace '\\','/')" 2>$null | Out-Null
if (Test-Path $outFull) { "OK $htmlFile + $inject -> $outFull" } else { "FAIL $htmlFile" }
