"""Generate 800px mobile variants of bundled CMS photos; never touch uploads.
Requires Pillow. Run after changing bundled source photos.
"""
import hashlib
import json
from pathlib import Path
from PIL import Image, ImageOps

root = Path(__file__).resolve().parents[1]
public = root / 'public'
paths = set()
def collect(value):
    if isinstance(value, dict):
        for child in value.values(): collect(child)
    elif isinstance(value, list):
        for child in value: collect(child)
    elif isinstance(value, str) and value.startswith(('/images/', '/home/')):
        paths.add(value)
for filename in ('homepage.json', 'services-page.json', 'journeys.json'):
    collect(json.loads((public / 'api/data' / filename).read_text()))
manifest = {}
before = after = 0
for url in sorted(paths):
    original = public / url.lstrip('/')
    if not original.is_file() or original.suffix.lower() not in ('.webp', '.jpg', '.jpeg', '.png'): continue
    source = original.with_suffix('.webp') if original.with_suffix('.webp').exists() else original
    with Image.open(source) as image:
        image = ImageOps.exif_transpose(image)
        if image.width <= 1000 or source.stat().st_size < 60000: continue
        digest = hashlib.sha256(source.read_bytes()).hexdigest()[:12]
        target = public / 'images/responsive' / (digest + '-800.webp')
        target.parent.mkdir(exist_ok=True)
        image.resize((800, round(image.height * 800 / image.width)), Image.Resampling.LANCZOS).save(target, 'WEBP', quality=82, method=6)
        if target.stat().st_size >= source.stat().st_size: continue
        manifest[url] = '/' + target.relative_to(public).as_posix()
        manifest['/' + source.relative_to(public).as_posix()] = manifest[url]
        before += source.stat().st_size
        after += target.stat().st_size
(root / 'src/data/mobileImages.json').write_text(json.dumps(manifest, indent=2) + '\n')
print(json.dumps({'mapped_paths':len(manifest), 'original_bytes':before, 'mobile_bytes':after}))
