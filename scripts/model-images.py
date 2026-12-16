"""Make compact WebP previews and tint masks from the two Cycles passes."""
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageFilter, ImageOps

source = Path(sys.argv[1])
out = Path("public/hardware")
for name in ["motherboard", "fan"]:
    base = Image.open(source / f"{name}.png").convert("RGBA")
    lit = Image.open(source / f"{name}-lit.png").convert("RGBA")
    bounds = base.getchannel("A").getbbox()
    base = base.crop(bounds)
    lit = lit.crop(bounds)
    delta = ImageChops.subtract(lit.convert("L"), base.convert("L"))
    core = delta.point(lambda v: max(0, v - 6) * 2.5)
    mask = core
    for radius, strength in [(5, .44), (22, .35)]:
        mask = ImageChops.add(mask, core.filter(ImageFilter.GaussianBlur(radius))
                              .point(lambda v: v * strength))
    tint = Image.new("RGBA", mask.size, "white")
    tint.putalpha(ImageChops.multiply(mask, base.getchannel("A")))
    tint.save(out / f"{name}-light.webp", lossless=True, method=6)
    base.save(out / f"{name}.webp", quality=92, method=6)
    thumb = ImageOps.contain(lit, (100, 84), Image.Resampling.LANCZOS)
    thumb.save(out / f"{name}-mini.webp", quality=92)
