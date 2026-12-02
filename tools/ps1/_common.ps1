# Общие пути и поиск Chrome для скриптов проверки.
# Пути больше НЕ захардкожены: всё считается от расположения самого скрипта,
# поэтому перенос проекта на другую машину ничего не ломает. Chrome ищется в
# CHROME_BIN, затем в стандартном месте Windows.
$ErrorActionPreference = 'Stop'
$TOOLS  = Split-Path -Parent $PSScriptRoot          # tools/
$ROOT   = Split-Path -Parent $TOOLS                 # корень проекта
$DIST   = Join-Path $ROOT 'dist'
$CHECKS = Join-Path $TOOLS 'checks'

function Get-ChromePath {
  $c = $env:CHROME_BIN
  if ($c -and (Test-Path $c)) { return $c }
  $def = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
  if (Test-Path $def) { return $def }
  throw 'Chrome не найден. Установи переменную CHROME_BIN (путь к chrome.exe).'
}
# html ищется как указано, затем в dist/, затем в tools/checks
function Resolve-GameHtml([string]$f) {
  if ([IO.Path]::IsPathRooted($f)) { if (Test-Path $f) { return $f } }
  else {
    foreach ($c in @((Join-Path $ROOT $f), (Join-Path $DIST $f), (Join-Path $CHECKS $f), (Join-Path $TOOLS $f))) {
      if (Test-Path $c) { return $c }
    }
  }
  # debug.html — производный файл: собираем на месте, он не хранится в репозитории
  if ($f -like '*debug.html') {
    node (Join-Path $TOOLS 'build.js') '--debug' | Out-Null
    $d = Join-Path $DIST 'debug.html'
    if (Test-Path $d) { return $d }
  }
  throw "нет файла: $f"
}
function Resolve-Inject([string]$f) {
  foreach ($c in @((Join-Path $CHECKS $f), (Join-Path $ROOT $f), (Join-Path $TOOLS $f))) {
    if (Test-Path $c) { return $c }
  }
  throw "нет инжекта: $f"
}
function Ensure-Dist { if (-not (Test-Path $DIST)) { New-Item -ItemType Directory -Path $DIST | Out-Null } }
function FileUrl([string]$p) { 'file:///' + ($p -replace '\\', '/') }
