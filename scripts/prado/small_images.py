"""Makes a small copy of every Prado photo in images/small, for the plan and the 3D rooms.

Usage: python scripts/prado/small_images.py
Needs Pillow. It is safe to run again: it rewrites the copies and removes the ones without a photo.
"""
from pathlib import Path

from PIL import Image

LONG_SIDE = 480
QUALITY = 80

images = Path(__file__).resolve().parents[2] / "public/museums/prado/images"
small = images / "small"
small.mkdir(exist_ok=True)

photos = sorted(images.glob("*.jpg"))
for photo in photos:
    with Image.open(photo) as image:
        # thumbnail() keeps the proportions and never enlarges.
        image.thumbnail((LONG_SIDE, LONG_SIDE), Image.Resampling.LANCZOS)
        image.save(small / photo.name, quality=QUALITY, optimize=True, progressive=True)

names = {photo.name for photo in photos}
for copy in small.glob("*.jpg"):
    if copy.name not in names:
        copy.unlink()

copies = list(small.glob("*.jpg"))
print(f"{len(copies)} small photos, {sum(copy.stat().st_size for copy in copies) / 1e6:.1f} MB")
