$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$bitmap = [Drawing.Bitmap]::new(640, 360)
$graphics = [Drawing.Graphics]::FromImage($bitmap)
$icon = [Drawing.Image]::FromFile((Join-Path $root 'assets\hromadahr.png'))
$title = [Drawing.Font]::new('Segoe UI', 32, [Drawing.FontStyle]::Bold)
$subtitle = [Drawing.Font]::new('Segoe UI', 14)
$accent = [Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml('#6F5AA5'))
$text = [Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml('#594681'))
$background = [Drawing.Drawing2D.LinearGradientBrush]::new(
  [Drawing.Rectangle]::new(0, 0, 640, 360),
  [Drawing.ColorTranslator]::FromHtml('#FFFFFF'),
  [Drawing.ColorTranslator]::FromHtml('#F0ECF8'), 35)
try {
  $graphics.SmoothingMode = [Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $graphics.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $graphics.TextRenderingHint = [Drawing.Text.TextRenderingHint]::AntiAliasGridFit
  $graphics.FillRectangle($background, 0, 0, 640, 360)
  $graphics.FillRectangle($accent, 0, 0, 640, 6)
  $graphics.DrawImage($icon, 64, 113, 112, 112)
  $graphics.DrawString('HromadaHR', $title, $text, 199, 117)
  $graphics.DrawString('Кадровий облік громади', $subtitle, $text, 202, 180)
  $bitmap.Save((Join-Path $root 'assets\installer-splash.png'), [Drawing.Imaging.ImageFormat]::Png)
} finally {
  $background.Dispose(); $text.Dispose(); $accent.Dispose()
  $subtitle.Dispose(); $title.Dispose(); $icon.Dispose(); $graphics.Dispose(); $bitmap.Dispose()
}
