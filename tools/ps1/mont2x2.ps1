# Собирает 4 скриншота в одну сетку 2x2 (для быстрой сравнительной оценки).
# Использование: pwsh tools/ps1/mont2x2.ps1 out.png a.png b.png c.png d.png
param([Parameter(Mandatory=$true)][string]$out,
      [Parameter(Mandatory=$true)][string[]]$imgs)
Add-Type -AssemblyName System.Drawing
. (Join-Path $PSScriptRoot '_common.ps1')
Ensure-Dist
$w = 640; $h = 400
$bmp = New-Object System.Drawing.Bitmap ($w*2), ($h*2)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.Clear([System.Drawing.Color]::Black)
for ($i = 0; $i -lt 4 -and $i -lt $imgs.Count; $i++) {
  $p = if ([IO.Path]::IsPathRooted($imgs[$i])) { $imgs[$i] } else { Join-Path $DIST $imgs[$i] }
  if (-not (Test-Path $p)) { continue }
  $im = [System.Drawing.Image]::FromFile($p)
  $x = ($i % 2) * $w; $y = [math]::Floor($i / 2) * $h
  $g.DrawImage($im, $x, $y, $w, $h)
  $im.Dispose()
  $pen = New-Object System.Drawing.Pen ([System.Drawing.Color]::Yellow), 2
  $g.DrawRectangle($pen, $x, $y, $w-1, $h-1)
  $g.DrawString(($i+1).ToString(), (New-Object System.Drawing.Font('Arial', 22, [System.Drawing.FontStyle]::Bold)), [System.Drawing.Brushes]::Yellow, ($x+8), ($y+6))
}
$g.Dispose()
$dest = Join-Path $DIST $out
$bmp.Save($dest, [System.Drawing.Imaging.ImageFormat]::Png)
$bmp.Dispose()
"OK $dest"
