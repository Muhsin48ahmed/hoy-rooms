"""Enhance listing photos: crop to 4:5, fix exposure/colour, sharpen, strip metadata (incl. GPS).

    python3 tools/enhance_photos.py <set> <folder of originals as .jpg> <output folder>

<set> is a key of PHOTO_SETS. "indoor" photos (dim rooms) get brightened against their white
furniture; "outdoor" photos (bright daylight) only get their shadows lifted, so the sky doesn't blow out.
"""
import sys, os
import numpy as np
from PIL import Image, ImageOps, ImageFilter, ImageEnhance

RATIO = 5 / 4  # height / width
LONG_EDGE = {"lg": 1500, "sm": 720}

# For each set: the editing profile, and original name -> (output slug, x, y, width)
# with x, y, width as fractions of the original frame.
PHOTO_SETS = {
    "single": {
        "profile": "indoor",
        "photos": {
            "IMG_1513": ("single-1", 0.00, 0.06, 1.00),
            "IMG_1520": ("single-2", 0.15, 0.20, 0.85),
            "IMG_1515": ("single-3", 0.10, 0.155, 0.90),
            "IMG_1517": ("single-4", 0.33, 0.17, 0.67),
            "IMG_1525": ("single-5", 0.10, 0.12, 0.80),
            "IMG_1526": ("single-6", 0.00, 0.06, 1.00),
            "IMG_1523": ("single-7", 0.02, 0.17, 0.85),
        },
    },
    "compound": {
        "profile": "outdoor",
        "photos": {
            "IMG_1543": ("compound-1", 0.00, 0.06, 1.00),
            "IMG_1535": ("compound-2", 0.00, 0.06, 1.00),
            "IMG_1537": ("compound-3", 0.00, 0.06, 1.00),
            "IMG_1540": ("compound-4", 0.00, 0.06, 1.00),
            "IMG_1541": ("compound-5", 0.00, 0.06, 1.00),
            "IMG_1538": ("compound-6", 0.15, 0.15, 0.85),
        },
    },
}

def crop(im, x, y, w):
    W, H = im.size
    cw = round(w * W)
    ch = round(cw * RATIO)
    left, top = round(x * W), round(y * H)
    top = min(top, H - ch)
    return im.crop((left, top, left + cw, top + ch))

WHITE_TARGET = 232  # where white furniture/tiles should land after exposure
SHOULDER = 205  # highlights above this roll off instead of clipping

def white_reference(arr):
    # bright, low-chroma pixels: white furniture, ceiling, tiles
    px = arr.reshape(-1, 3)
    lum = px.mean(axis=1)
    chroma = px.max(axis=1) - px.min(axis=1)
    mask = (lum > np.percentile(lum, 80)) & (chroma < np.percentile(chroma, 50))
    return px[mask].mean(axis=0)

def white_balance(arr, ref, strength=0.9):
    gain = ref.mean() / ref
    return arr * (1 + (gain - 1) * strength)

def expose(arr, ref):
    v = arr * (WHITE_TARGET / ref.mean())
    head = 255 - SHOULDER
    rolled = SHOULDER + head * (1 - np.exp(-(v - SHOULDER) / head))
    return np.where(v < SHOULDER, v, rolled)

def lift_shadows(arr, gamma=0.92):
    return 255 * (np.clip(arr, 0, 255) / 255) ** gamma

# Brightens dark areas only, leaving bright sky and sunlit walls as they are.
def open_shadows(arr, amount=0.35):
    lum = arr.mean(axis=2, keepdims=True) / 255
    lift = (1 - lum) ** 2 * amount
    return arr + (255 - arr) * lift * 0.5

def finish(arr, warmth, clarity, contrast, color):
    arr = arr * np.array(warmth)
    im = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))
    im = im.filter(ImageFilter.UnsharpMask(radius=24, percent=clarity, threshold=0))
    im = ImageEnhance.Contrast(im).enhance(contrast)
    return ImageEnhance.Color(im).enhance(color)

def enhance(path, profile):
    im = ImageOps.exif_transpose(Image.open(path)).convert("RGB")
    arr = np.asarray(im).astype(np.float32)
    if profile == "indoor":
        ref = white_reference(arr)
        arr = lift_shadows(expose(white_balance(arr, ref), ref))
        return finish(arr, [1.03, 1.0, 0.955], clarity=14, contrast=1.05, color=1.1)  # walls stay grey-blue
    if profile == "outdoor":
        return finish(open_shadows(arr), [1.02, 1.0, 0.98], clarity=10, contrast=1.04, color=1.06)
    raise ValueError(f"unknown profile {profile!r}")

def main(set_name, src_dir, out_dir):
    if set_name not in PHOTO_SETS:
        sys.exit(f"unknown set {set_name!r}; choose from {', '.join(PHOTO_SETS)}")
    photo_set = PHOTO_SETS[set_name]
    os.makedirs(out_dir, exist_ok=True)
    for name, (slug, x, y, w) in photo_set["photos"].items():
        im = crop(enhance(os.path.join(src_dir, name + ".jpg"), photo_set["profile"]), x, y, w)
        for size, edge in LONG_EDGE.items():
            out = im.copy()
            out.thumbnail((edge, edge), Image.LANCZOS)
            out = out.filter(ImageFilter.UnsharpMask(radius=1.2, percent=70, threshold=2))
            dest = os.path.join(out_dir, f"{slug}-{size}.webp")
            out.save(dest, "WEBP", quality=80, method=6)  # no exif -> GPS stripped
            print(dest, out.size, os.path.getsize(dest) // 1024, "KB")

if __name__ == "__main__":
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    main(*sys.argv[1:])
