Add-Type -AssemblyName System.Drawing

$src = "C:\Users\B_A Technology\Desktop\Regideso\Regideso logo.jpg"
$root = "C:\Users\B_A Technology\Desktop\Regideso"

$csharp = @'
using System;
using System.Drawing;
using System.Drawing.Imaging;

public static class LogoPrep
{
    static bool IsInk(Color c) { return c.R < 232 || c.G < 232 || c.B < 232; }

    public static int[] Prepare(string source, string fullOut, string markOut, string wordOut)
    {
        using (var original = new Bitmap(source))
        {
            int w = original.Width, h = original.Height;
            var pixels = new Color[w * h];
            for (int y = 0; y < h; y++)
                for (int x = 0; x < w; x++)
                    pixels[y * w + x] = original.GetPixel(x, y);

            int minX = w, minY = h, maxX = -1, maxY = -1;
            for (int y = 0; y < h; y++)
                for (int x = 0; x < w; x++)
                    if (IsInk(pixels[y * w + x]))
                    {
                        if (x < minX) minX = x;
                        if (x > maxX) maxX = x;
                        if (y < minY) minY = y;
                        if (y > maxY) maxY = y;
                    }
            if (maxX < 0) throw new Exception("empty logo");

            // Ligne vide la plus large entre le pictogramme et le mot-symbole.
            int bestStart = -1, bestLen = 0, runStart = -1;
            for (int y = minY; y <= maxY; y++)
            {
                bool ink = false;
                for (int x = minX; x <= maxX && !ink; x++) ink = IsInk(pixels[y * w + x]);
                if (!ink)
                {
                    if (runStart < 0) runStart = y;
                }
                else if (runStart >= 0)
                {
                    if (y - runStart > bestLen) { bestLen = y - runStart; bestStart = runStart; }
                    runStart = -1;
                }
            }

            int split = -1;
            if (bestLen > h / 40 && bestStart > minY && bestStart < maxY)
                split = bestStart + bestLen / 2;

            WriteRegion(pixels, w, minX, minY, maxX, maxY, fullOut, 640);
            if (split > 0)
            {
                WriteRegion(pixels, w, minX, minY, maxX, split, markOut, 320);
                WriteRegion(pixels, w, minX, split, maxX, maxY, wordOut, 640);
            }
            return new int[] { maxX - minX + 1, maxY - minY + 1, split };
        }
    }

    static void WriteRegion(Color[] pixels, int w, int x0, int y0, int x1, int y1, string path, int maxWidth)
    {
        // Cadrage serré sur l'encre de la zone demandée.
        int rx0 = int.MaxValue, ry0 = int.MaxValue, rx1 = -1, ry1 = -1;
        for (int y = y0; y <= y1; y++)
            for (int x = x0; x <= x1; x++)
                if (IsInk(pixels[y * w + x]))
                {
                    if (x < rx0) rx0 = x;
                    if (x > rx1) rx1 = x;
                    if (y < ry0) ry0 = y;
                    if (y > ry1) ry1 = y;
                }
        if (rx1 < 0) return;
        x0 = rx0; y0 = ry0; x1 = rx1; y1 = ry1;

        int cw = x1 - x0 + 1, ch = y1 - y0 + 1;
        using (var bmp = new Bitmap(cw, ch, PixelFormat.Format32bppArgb))
        {
            for (int y = 0; y < ch; y++)
            {
                for (int x = 0; x < cw; x++)
                {
                    Color c = pixels[(y + y0) * w + (x + x0)];
                    int min = Math.Min(c.R, Math.Min(c.G, c.B));
                    // Fond blanc -> alpha, couleur non pré-multipliée.
                    int a = 255 - min;
                    if (a <= 6) { bmp.SetPixel(x, y, Color.Transparent); continue; }
                    int r = Math.Min(255, Math.Max(0, (c.R * 255 - 255 * (255 - a)) / a));
                    int g = Math.Min(255, Math.Max(0, (c.G * 255 - 255 * (255 - a)) / a));
                    int b = Math.Min(255, Math.Max(0, (c.B * 255 - 255 * (255 - a)) / a));
                    bmp.SetPixel(x, y, Color.FromArgb(a, r, g, b));
                }
            }
            if (cw > maxWidth)
            {
                int nh = (int)Math.Round((double)ch * maxWidth / cw);
                using (var scaled = new Bitmap(maxWidth, nh, PixelFormat.Format32bppArgb))
                {
                    using (var g = Graphics.FromImage(scaled))
                    {
                        g.InterpolationMode = System.Drawing.Drawing2D.InterpolationMode.HighQualityBicubic;
                        g.PixelOffsetMode = System.Drawing.Drawing2D.PixelOffsetMode.HighQuality;
                        g.SmoothingMode = System.Drawing.Drawing2D.SmoothingMode.HighQuality;
                        g.DrawImage(bmp, 0, 0, maxWidth, nh);
                    }
                    scaled.Save(path, ImageFormat.Png);
                }
            }
            else
            {
                bmp.Save(path, ImageFormat.Png);
            }
        }
    }
}
'@

Add-Type -TypeDefinition $csharp -ReferencedAssemblies System.Drawing

$billing = Join-Path $root "facturation\public"
$full = Join-Path $billing "regideso-logo.png"
$mark = Join-Path $billing "regideso-mark.png"
$word = Join-Path $billing "regideso-wordmark.png"

$info = [LogoPrep]::Prepare($src, $full, $mark, $word)
"full=${($info[0])}x${($info[1])} split=$($info[2])"

New-Item -ItemType Directory -Force -Path (Join-Path $root "comptabilite\public") | Out-Null
Copy-Item $full (Join-Path $root "comptabilite\public\regideso-logo.png") -Force
Copy-Item $mark (Join-Path $root "comptabilite\public\regideso-mark.png") -Force
Copy-Item $word (Join-Path $root "comptabilite\public\regideso-wordmark.png") -Force
"copied"
