# Run a page in headless Chrome with an injected checker and print the <title> (the checker writes results there).
# Usage: .\chkrun.ps1 <htmlFile relative to project root or _build> <injectFile in _build>
param([string]$html = '_build\debug.html', [string]$inject = 'err_inject.js', [int]$budget = 20000)
$dir = 'C:\Users\afrion\AI_projects\ball_scratch'
$b = Join-Path $dir '_build'
$srcPath = if ([IO.Path]::IsPathRooted($html)) { $html } elseif (Test-Path (Join-Path $dir $html)) { Join-Path $dir $html } else { Join-Path $b $html }
# debug.html — производный файл: собираем по месту, если его нет (он не хранится в репозитории)
if ($srcPath -like '*debug.html' -and -not (Test-Path $srcPath)) { node (Join-Path $b 'build.js') '--debug' | Out-Null }
if (-not (Test-Path $srcPath)) { "MISSING $srcPath"; exit 1 }
$src = Get-Content $srcPath -Raw -Encoding UTF8
$inj = Get-Content (Join-Path $b $inject) -Raw -Encoding UTF8
$html2 = $src.Replace('</body>', "<script>`n$inj`n</script>`n</body>")
$tmp = Join-Path $b ("_chk_" + [IO.Path]::GetFileNameWithoutExtension($inject) + "_" + [IO.Path]::GetFileNameWithoutExtension($srcPath) + ".html")
Set-Content -Path $tmp -Value $html2 -Encoding UTF8
$chrome = "C:\Program Files\Google\Chrome\Application\chrome.exe"
$out = & $chrome --headless=new --disable-gpu --user-data-dir="$env:TEMP\scratch_chk" --allow-file-access-from-files `
  --virtual-time-budget=$budget --dump-dom "file:///$($tmp -replace '\\','/')" 2>$null | Out-String
$m = [regex]::Match($out, '<title>([^<]*)</title>')
if ($m.Success) { "TITLE: $($m.Groups[1].Value)" } else { "NO TITLE; bytes=$($out.Length)" }
