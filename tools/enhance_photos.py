"""Professional edit for listing photos: straighten, tone, local contrast, vibrance, sky clean-up,
crop, and export as compressed WebP without metadata (so no GPS location).

    python3 tools/enhance_photos.py <set> <folder of sources> <output folder>

<set> is a key of PHOTO_SETS. Profiles:
  indoor   dim room photos: brightened against their white furniture
  outdoor  daylight photos: shadows opened, power lines removed from the sky, sky deepened
  regrade  photos already edited once (the room photos on the site): colour and contrast only
Every photo gets the same finishing grade, so the whole site looks like one photo shoot.
"""
import sys, os
import numpy as np
from PIL import Image, ImageOps, ImageFilter, ImageEnhance

RATIO = 5 / 4  # height / width of the standard (portrait) crop
WIDE_RATIO = 9 / 16  # height / width of the wide crop used for the full-width hero
LONG_EDGE = {"lg": 1500, "sm": 720}
WIDE_WIDTHS = {"wide": 2000, "wide-sm": 1100}
WORK_EDGE = 3200  # originals are scaled to this long edge before editing (plenty for the outputs)

# For each source: (output slug, crop, straighten).
#   crop:       (x, y, width) fractions of the frame for the 4:5 crop, or None to keep the frame
#   straighten: (rotate degrees, keystone) — keystone > 0 widens the top, < 0 narrows it
# Optional "wide": source -> (y fraction where a 16:9 band starts, extra shadow lift), for photos
# used full-width behind text. Optional "retouch": source -> boxes (x0, y0, x1, y1 fractions)
# where printed text (e.g. a phone number on a water tank) is painted out with the surface colour.
PHOTO_SETS = {
    "single": {
        "profile": "regrade",
        "photos": {
            "single-1-lg.webp": ("single-1", None, (0, 0)),
            "single-2-lg.webp": ("single-2", None, (0, 0)),
            "single-3-lg.webp": ("single-3", None, (0, 0)),
            "single-4-lg.webp": ("single-4", None, (0, 0)),
            "single-5-lg.webp": ("single-5", None, (0, 0)),
            "single-6-lg.webp": ("single-6", None, (0, 0)),
            "single-7-lg.webp": ("single-7", None, (0, 0)),
        },
    },
    # Three-Bedroom, unit 1 (grey velvet sofas) and unit 2 (traditional majlis seating)
    "three-a": {
        "profile": "indoor",
        "photos": {
            "IMG_1581.jpg": ("three-a-1", (0.0, 0.05, 1.0), (0, 0)),  # bedroom with washroom
            "IMG_1577.jpg": ("three-a-2", (0.0, 0.05, 1.0), (0, 0)),  # sitting room
            "IMG_1579.jpg": ("three-a-3", (0.0, 0.05, 1.0), (0, 0)),  # sitting room, TV
            "IMG_1583.jpg": ("three-a-4", (0.0, 0.05, 1.0), (0, 0)),  # bedroom floor seating
            "IMG_1586.jpg": ("three-a-5", (0.0, 0.05, 1.0), (0, 0)),  # washroom
            "IMG_1571.jpg": ("three-a-6", (0.0, 0.05, 1.0), (0, 0)),  # guest room
            "IMG_1573.jpg": ("three-a-7", (0.0, 0.05, 1.0), (0, 0)),  # guest room seating
            "IMG_1575.jpg": ("three-a-8", (0.0, 0.05, 1.0), (0, 0)),  # own front door
        },
    },
    "three-b": {
        "profile": "indoor",
        "photos": {
            "IMG_1588.jpg": ("three-b-1", (0.0, 0.05, 1.0), (0, 0)),  # bedroom with washroom
            "IMG_1593.jpg": ("three-b-2", (0.0, 0.05, 1.0), (0, 0)),  # majlis sitting room
            "IMG_1595.jpg": ("three-b-3", (0.0, 0.05, 1.0), (0, 0)),  # sitting room, TV
            "IMG_1589.jpg": ("three-b-4", (0.0, 0.05, 1.0), (0, 0)),  # bedroom corner
            "IMG_1591.jpg": ("three-b-5", (0.0, 0.05, 1.0), (0, 0)),  # washroom
            "IMG_1598.jpg": ("three-b-6", (0.0, 0.05, 1.0), (0, 0)),  # guest room
            "IMG_1597.jpg": ("three-b-7", (0.0, 0.05, 1.0), (0, 0)),  # guest bed
        },
    },
    "compound": {
        "profile": "outdoor",
        "photos": {
            "IMG_1543.jpg": ("compound-1", (0.00, 0.06, 1.00), (0, 0)),
            "IMG_1535.jpg": ("compound-2", (0.00, 0.06, 1.00), (0, 0)),
            "IMG_1537.jpg": ("compound-3", (0.00, 0.06, 1.00), (0, 0)),
            "IMG_1540.jpg": ("compound-4", (0.00, 0.06, 1.00), (0, 0)),
            "IMG_1541.jpg": ("compound-5", (0.00, 0.06, 1.00), (0, 0)),
            "IMG_1538.jpg": ("compound-6", (0.15, 0.15, 0.85), (0, 0)),
        },
        "wide": {"IMG_1543.jpg": (0.30, 0.55), "IMG_1538.jpg": (0.24, 0.25)},
        # a stranger's phone number printed on the water tank, seen in two photos
        "retouch": {"IMG_1537.jpg": [(0.272, 0.284, 0.322, 0.300)], "IMG_1538.jpg": [(0.770, 0.268, 0.815, 0.283)]},
    },
}

# --- geometry -------------------------------------------------------------------

def load(path):
    im = ImageOps.exif_transpose(Image.open(path)).convert("RGB")
    im.thumbnail((WORK_EDGE, WORK_EDGE), Image.LANCZOS)
    return im

def straighten(im, rotate_deg, keystone):
    W, H = im.size
    if keystone:
        k = abs(keystone) * W
        # source corners: upper-left, lower-left, lower-right, upper-right
        quad = (k, 0, 0, H, W, H, W - k, 0) if keystone > 0 else (0, 0, k, H, W - k, H, W, 0)
        im = im.transform((W, H), Image.QUAD, quad, Image.BICUBIC)
    if rotate_deg:
        im = im.rotate(rotate_deg, Image.BICUBIC)
        zoom = 1 + abs(np.radians(rotate_deg)) * 1.4  # crop away the corners rotation leaves
        cw, ch = W / zoom, H / zoom
        im = im.crop(((W - cw) / 2, (H - ch) / 2, (W + cw) / 2, (H + ch) / 2)).resize((W, H), Image.LANCZOS)
    return im

def crop(im, spec):
    if spec is None:
        return im
    x, y, w = spec
    W, H = im.size
    cw = round(w * W)
    ch = min(round(cw * RATIO), H)
    left, top = round(x * W), min(round(y * H), H - ch)
    return im.crop((left, top, left + cw, top + ch))

def wide_crop(im, y):
    W, H = im.size
    ch = round(W * WIDE_RATIO)
    top = min(round(y * H), H - ch)
    return im.crop((0, top, W, top + ch))

# --- tone -----------------------------------------------------------------------

WHITE_TARGET = 232  # where white furniture should land in dim room photos
SHOULDER = 205  # highlights above this roll off instead of clipping

def white_reference(arr):
    px = arr.reshape(-1, 3)
    lum = px.mean(axis=1)
    chroma = px.max(axis=1) - px.min(axis=1)
    mask = (lum > np.percentile(lum, 80)) & (chroma < np.percentile(chroma, 50))
    return px[mask].mean(axis=0)

def expose_indoor(arr):
    ref = white_reference(arr)
    arr = arr * (1 + (ref.mean() / ref - 1) * 0.9)  # white balance on the white furniture
    v = arr * (WHITE_TARGET / ref.mean())
    head = 255 - SHOULDER
    v = np.where(v < SHOULDER, v, SHOULDER + head * (1 - np.exp(-(v - SHOULDER) / head)))
    return 255 * (np.clip(v, 0, 255) / 255) ** 0.92

def open_shadows(arr, amount=0.4):
    lum = arr.mean(axis=2, keepdims=True) / 255
    return arr + (255 - arr) * (1 - lum) ** 2 * amount * 0.5

CURVE_STRENGTH = 0.025

def gentle_curve(arr):
    # soft S-curve: a little more depth in the darks, a little more sparkle in the lights
    x = np.clip(arr, 0, 255) / 255
    return 255 * (x - CURVE_STRENGTH * np.sin(2 * np.pi * x))

# --- colour ---------------------------------------------------------------------

def vibrance(arr, amount):
    # boosts muted colours more than ones that are already strong
    mx, mn = arr.max(axis=2, keepdims=True), arr.min(axis=2, keepdims=True)
    sat = (mx - mn) / np.maximum(mx, 1)
    lum = arr.mean(axis=2, keepdims=True)
    return lum + (arr - lum) * (1 + amount * (1 - sat))

def warm(arr, r=1.02, b=0.975):
    return arr * np.array([r, 1.0, b])

# --- sky ------------------------------------------------------------------------

WIRE_CONTRAST = 3  # how much darker than the sky a pixel must be to count as a line
STRUCTURE_DENSITY = 0.1  # share of dark pixels nearby above which it's a structure (the mast), not a line

def blur(channel, radius):
    img = Image.fromarray(np.clip(channel * 255, 0, 255).astype(np.uint8))
    return np.asarray(img.filter(ImageFilter.GaussianBlur(radius))).astype(np.float32) / 255

def sky_mask(arr):
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]
    return ((b > 135) & (b > r + 28) & (b >= g - 4)).astype(np.float32)

def clean_sky(arr):
    """Paint thin power lines out of open blue sky, then give the sky a clean, deeper blue."""
    sky = sky_mask(arr)
    radius = max(arr.shape[1] / 120, 8)
    around = blur(sky, radius)

    def sky_fill(clean):
        # what the sky would look like here, averaged from nearby clean sky only
        weight = blur(clean, radius)
        fill = np.stack([blur(arr[..., c] / 255 * clean, radius) for c in range(3)], axis=2) * 255
        return fill / np.maximum(weight[..., None], 1e-3)

    # a line is a thin stroke darker than the sky around it, with sky on both sides.
    # Buildings are too wide to have sky all round; the mast's lattice is dense, while a line
    # is a lone stroke, so anything with lots of dark pixels nearby is left alone.
    darker = sky_fill(sky).mean(axis=2) - arr.mean(axis=2)
    candidates = ((darker > WIRE_CONTRAST) & (around > 0.7)).astype(np.float32)
    dense = blur(candidates, radius * 1.5) > STRUCTURE_DENSITY
    wire = candidates * ~dense
    wire = np.clip(blur(wire, 3) * 4, 0, 1)  # widen a little to take the soft edges too
    # rebuild the sky without the lines' soft edges in it, so no faint ghost is left behind
    fill = sky_fill(sky * (blur(candidates, 4) < 0.02))
    arr = arr * (1 - wire[..., None]) + fill * wire[..., None]
    # deeper, cleaner blue towards the top of the sky
    soft = blur(np.maximum(sky, wire), 3)[..., None]
    h = arr.shape[0]
    height = (1 - np.arange(h) / h)[:, None, None]
    deep = arr * np.array([0.9, 0.95, 1.02]) * (0.97 + 0.03 * (1 - height))
    return arr * (1 - soft * 0.6) + deep * soft * 0.6

# --- finishing ------------------------------------------------------------------

def to_image(arr):
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))

def finish(im, clarity):
    im = im.filter(ImageFilter.UnsharpMask(radius=max(im.width / 90, 12), percent=clarity, threshold=0))  # local contrast
    return ImageEnhance.Contrast(im).enhance(1.05)

PROFILES = {
    "indoor": lambda arr: (vibrance(warm(gentle_curve(expose_indoor(arr)), 1.03, 0.955), 0.25), 18),
    "outdoor": lambda arr: (vibrance(warm(gentle_curve(clean_sky(open_shadows(arr, 0.6)))), 0.3), 22),
    "regrade": lambda arr: (vibrance(warm(gentle_curve(open_shadows(arr, 0.3)), 1.02, 0.98), 0.24), 18),
}

PRINT_DARKNESS = 175  # printed letters are darker than this; the surface around them is lighter
SURFACE_LIGHTNESS = 140
SURFACE_BLEND = 14  # how far around each letter the surface colour is sampled

def paint_out_print(im, boxes):
    """Replace dark printed letters inside each box with the surrounding light surface colour."""
    arr = np.asarray(im).astype(np.float32).copy()
    H, W = arr.shape[:2]
    for x0, y0, x1, y1 in boxes:
        l, t, r, b = round(x0 * W), round(y0 * H), round(x1 * W), round(y1 * H)
        patch = arr[t:b, l:r]
        lum = patch.mean(axis=2)
        letters = ((patch[..., 2] > patch[..., 0] + 20) & (lum < PRINT_DARKNESS)).astype(np.float32)
        letters = np.clip(blur(letters, 2) * 4, 0, 1)  # include the letters' soft edges
        surface = ((letters < 0.05) & (lum > SURFACE_LIGHTNESS)).astype(np.float32)
        weight = blur(surface, SURFACE_BLEND)
        fill = np.stack([blur(patch[..., c] / 255 * surface, SURFACE_BLEND) for c in range(3)], axis=2) * 255
        fallback = patch[surface > 0].mean(axis=0) if surface.any() else patch.mean(axis=(0, 1))
        fill = np.where(weight[..., None] > 0.05, fill / np.maximum(weight[..., None], 1e-3), fallback)
        arr[t:b, l:r] = patch * (1 - letters[..., None]) + fill * letters[..., None]
    return to_image(arr)

def edit(path, profile, straighten_spec, retouch=()):
    im = load(path)
    if retouch:
        im = paint_out_print(im, retouch)
    im = straighten(im, *straighten_spec)
    arr, clarity = PROFILES[profile](np.asarray(im).astype(np.float32))
    return finish(to_image(arr), clarity)

def save(im, path, edge=None, width=None):
    out = im.copy()
    if edge:
        out.thumbnail((edge, edge), Image.LANCZOS)
    if width and out.width > width:
        out = out.resize((width, round(out.height * width / out.width)), Image.LANCZOS)
    out = out.filter(ImageFilter.UnsharpMask(radius=1.1, percent=60, threshold=2))
    out.save(path, "WEBP", quality=82, method=6)  # saved without metadata, so no GPS
    print(os.path.basename(path), out.size, os.path.getsize(path) // 1024, "KB")

def main(set_name, src_dir, out_dir):
    if set_name not in PHOTO_SETS:
        sys.exit(f"unknown set {set_name!r}; choose from {', '.join(PHOTO_SETS)}")
    photo_set = PHOTO_SETS[set_name]
    os.makedirs(out_dir, exist_ok=True)
    for source, (slug, crop_spec, straighten_spec) in photo_set["photos"].items():
        retouch = photo_set.get("retouch", {}).get(source, ())
        edited = edit(os.path.join(src_dir, source), photo_set["profile"], straighten_spec, retouch)
        portrait = crop(edited, crop_spec)
        for size, edge in LONG_EDGE.items():
            save(portrait, os.path.join(out_dir, f"{slug}-{size}.webp"), edge=edge)
        if source in photo_set.get("wide", {}):
            band_top, lift = photo_set["wide"][source]
            band = wide_crop(edited, band_top)
            band = to_image(open_shadows(np.asarray(band).astype(np.float32), lift))
            for size, width in WIDE_WIDTHS.items():
                save(band, os.path.join(out_dir, f"{slug}-{size}.webp"), width=width)

if __name__ == "__main__":
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    main(*sys.argv[1:])
