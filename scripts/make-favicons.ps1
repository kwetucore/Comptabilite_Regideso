Add-Type -AssemblyName System.Drawing

$root = "C:\Users\B_A Technology\Desktop\Regideso"
$billing = Join-Path $root "facturation"
$source = Join-Path $billing "public\regideso-mark.png"

function New-Icon([string]$path, [int]$size) {
  $mark = [System.Drawing.Image]::FromFile($source)
  try {
    $bitmap = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    try {
      $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
      try {
        $graphics.Clear([System.Drawing.Color]::White)
        $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
        $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality

        # Marge de 10 % : le pictogramme respire dans l'onglet du navigateur.
        $inner = [int]($size * 0.8)
        $scale = [Math]::Min($inner / $mark.Width, $inner / $mark.Height)
        $width = [int]($mark.Width * $scale)
        $height = [int]($mark.Height * $scale)
        $x = [int](($size - $width) / 2)
        $y = [int](($size - $height) / 2)
        $graphics.DrawImage($mark, $x, $y, $width, $height)
      } finally {
        $graphics.Dispose()
      }
      $bitmap.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
    } finally {
      $bitmap.Dispose()
    }
  } finally {
    $mark.Dispose()
  }
}

New-Icon (Join-Path $billing "public\favicon.png") 64
New-Icon (Join-Path $billing "public\apple-touch-icon.png") 180

Copy-Item (Join-Path $billing "public\favicon.png") (Join-Path $root "comptabilite\public\favicon.png") -Force
Copy-Item (Join-Path $billing "public\apple-touch-icon.png") (Join-Path $root "comptabilite\public\apple-touch-icon.png") -Force
Copy-Item (Join-Path $billing "public\favicon.svg") (Join-Path $root "comptabilite\public\favicon.svg") -Force

"favicons written"
