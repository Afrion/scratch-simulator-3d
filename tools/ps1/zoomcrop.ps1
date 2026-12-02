# Кроп с увеличением — чтобы читать мелкий текст на скриншоте.
# Использование: pwsh tools/ps1/zoomcrop.ps1 out.png in.png x y w h [scale]
param([Parameter(Mandatory=$true)][string]$out,
      [Parameter(Mandatory=$true)][string]$img,
      [int]$cx = 0, [int]$cy = 760, [int]$cw = 1280, [int]$ch = 40, [int]$scale = 2)
Add-Type -AssemblyName System.Drawing
. (Join-Path $PSScriptRoot '_common.ps1')
$p = if ([IO.Path]::IsPathRooted($img)) { $img } else { Join-Path $DIST $img }
if (-not (Test-Path $p)) { "MISSING $p"; exit 1 }
$im = [System.Drawing.Image]::FromFile($p)
$canvas = New-Object System.Drawing.Bitmap ([int]($cw * $scale)), ([int]($ch * $scale))
$g = [System.Drawing.Graphics]::FromImage($canvas)
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
$srcRect = New-Object System.Drawing.Rectangle -ArgumentList $cx, $cy, $cw, $ch
$dstRect = New-Object System.Drawing.Rectangle -ArgumentList 0, 0, ([int]($cw * $scale)), ([int]($ch * $scale))
$g.DrawImage($im, $dstRect, $srcRect, [System.Drawing.GraphicsUnit]::Pixel)
$g.Dispose(); $im.Dispose()
$dest = Join-Path $DIST $out
$canvas.Save($dest, [System.Drawing.Imaging.ImageFormat]::Png)
$canvas.Dispose()
"OK $dest"
