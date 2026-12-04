# Скриншот любого html с произвольным инжектом (для релизной сборки без __DBG).
# Использование: pwsh tools/ps1/shotany.ps1 [html] [inject] ["x,y,z[,tx,ty,tz]"] [out.png] [$gt] [hideHud] [panel] [w,h]
# $gt ('off'|'on') подставляется в инжекты золотого яичка как __GT__;
# $hideHud ('yes'|'no') — спрятать HUD и угловые кнопки, чтобы снять чистую панель;
# $panel идёт в ui_inject.js как __PANEL__ (start | help | lb); $size — окно съёмки.
param([string]$htmlFile = 'dist/index.html', [string]$inject = 'release_inject.js',
      [string]$pos = '0,0.15,3.0', [string]$out = 'shot_any.png', [string]$gt = 'off', [string]$hideHud = 'no',
      [string]$panel = 'start', [string]$size = '1280,800')
. (Join-Path $PSScriptRoot '_common.ps1')
Ensure-Dist
$src = Get-Content (Resolve-GameHtml $htmlFile) -Raw -Encoding UTF8
$inj = Get-Content (Resolve-Inject $inject) -Raw -Encoding UTF8
$inj = $inj.Replace('__POS__', $pos)
$inj = $inj.Replace('__GT__', $gt)
$inj = $inj.Replace('__PANEL__', $panel)
if ($hideHud -eq 'yes') {
  $inj = "<style>.hud,#cornerBar,#frost,#overheat,#toasts{display:none!important}</style>`n" + $inj
}
$html = $src.Replace('</body>', "<script>`n$inj`n</script>`n</body>")
$tag = [IO.Path]::GetFileNameWithoutExtension($inject)
$tmp = Join-Path $DIST "_any_${tag}_$([IO.Path]::GetFileNameWithoutExtension($out)).html"
Set-Content -Path $tmp -Value $html -Encoding UTF8
$outFull = Join-Path $DIST $out
Remove-Item $outFull -ErrorAction SilentlyContinue
# Chrome пишет «N bytes written» в stderr; PowerShell 5.1 превращает любую
# строку stderr в ошибку и роняет код возврата скрипта. Сливаем оба потока.
$ErrorActionPreference = 'SilentlyContinue'
& (Get-ChromePath) --headless=new --disable-gpu --user-data-dir="$env:TEMP\s3d_shot" --hide-scrollbars --window-size=$size `
  --allow-file-access-from-files `
  --virtual-time-budget=20000 --screenshot="$outFull" (FileUrl $tmp) 2>&1 | Out-Null
$ErrorActionPreference = 'Continue'
Remove-Item $tmp -Force
if (Test-Path $outFull) { "OK $htmlFile + $inject -> $outFull" } else { "FAIL $htmlFile" }
