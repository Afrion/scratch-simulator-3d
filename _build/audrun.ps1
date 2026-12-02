# Прогон инжекта, которому нужно РЕАЛЬНОЕ время аудио-потока (офлайн-рендер
# звука), а не только виртуальные кадры: бюджет времени здесь больше, чем в
# chkrun.ps1, и добавлен --autoplay-policy.
# Usage: .\audrun.ps1 <injectFile in _build> [virtualBudgetMs] [realTimeoutMs] [htmlFile] [queryString]
param([string]$inject = 'audio_inject.js', [int]$budget = 120000, [int]$real = 150000, [string]$html = 'debug.html', [string]$qs = '')
$dir = 'C:\Users\afrion\AI_projects\ball_scratch'
$b = Join-Path $dir '_build'
$srcPath = if (Test-Path (Join-Path $dir $html)) { Join-Path $dir $html } else { Join-Path $b $html }
if ($srcPath -like '*debug.html' -and -not (Test-Path $srcPath)) { node (Join-Path $b 'build.js') '--debug' | Out-Null }
if (-not (Test-Path $srcPath)) { "MISSING $srcPath"; exit 1 }
$src = Get-Content $srcPath -Raw -Encoding UTF8
$inj = Get-Content (Join-Path $b $inject) -Raw -Encoding UTF8
$html2 = $src.Replace('</body>', "<script>`n$inj`n</script>`n</body>")
$tmp = Join-Path $b ("_aud_" + [IO.Path]::GetFileNameWithoutExtension($inject) + ".html")
Set-Content -Path $tmp -Value $html2 -Encoding UTF8
$chrome = "C:\Program Files\Google\Chrome\Application\chrome.exe"
$out = & $chrome --headless=new --disable-gpu --user-data-dir="$env:TEMP\scratch_aud" --allow-file-access-from-files `
  --autoplay-policy=no-user-gesture-required --virtual-time-budget=$budget --timeout=$real --dump-dom "file:///$($tmp -replace '\\','/')$qs" 2>$null | Out-String
$m = [regex]::Match($out, '<title>([^<]*)</title>')
if ($m.Success) { "TITLE: $($m.Groups[1].Value)" } else { "NO TITLE; bytes=$($out.Length)" }
Remove-Item $tmp -Force
