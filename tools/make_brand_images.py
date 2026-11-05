"""Draw the Hoy Rooms logo mark as PNG icons and build the WhatsApp/social link-preview image.

Run from anywhere:  python3 tools/make_brand_images.py <site folder>
The vector logo lives in images/logo-mark.svg; this mirrors its geometry for raster sizes.
"""
import sys, os
from PIL import Image, ImageDraw, ImageFont, ImageFilter

TEAL, TEAL_SOFT, SAND, SAND_DEEP, CLAY, INK = "#1f3d3a", "#2d5752", "#f7f1e7", "#efe5d4", "#c0643b", "#1d2626"
SUPERSAMPLE = 8
OG_SIZE = (1200, 630)
FONT_DIR = "/System/Library/Fonts/Supplemental"


def draw_mark(size):
    """Same shapes as logo-mark.svg on a 64-unit grid, drawn large then downsampled for clean edges."""
    s = size * SUPERSAMPLE / 64
    im = Image.new("RGBA", (size * SUPERSAMPLE,) * 2, (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    u = lambda *v: [round(x * s) for x in v]
    d.rounded_rectangle(u(0, 0, 64, 64), radius=round(15 * s), fill=TEAL)
    d.rectangle(u(19, 29, 45, 52), fill=SAND)
    d.pieslice(u(19, 16, 45, 42), 180, 360, fill=SAND)
    d.rectangle(u(25, 30.5, 39, 52), fill=SAND_DEEP)
    d.pieslice(u(25, 23.5, 39, 37.5), 180, 360, fill=SAND_DEEP)
    d.ellipse(u(33.3, 37.8, 37.7, 42.2), fill=CLAY)
    d.rounded_rectangle(u(14, 51, 50, 54.2), radius=round(1.6 * s), fill=CLAY)
    return im.resize((size, size), Image.LANCZOS)


def font(name, size, index=0):
    return ImageFont.truetype(os.path.join(FONT_DIR, name), size, index=index)


def cover_crop(im, w, h):
    scale = max(w / im.width, h / im.height)
    im = im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
    left, top = (im.width - w) // 2, round((im.height - h) * 0.55)
    return im.crop((left, top, left + w, top + h))


def make_og(site):
    W, H = OG_SIZE
    photo_w = 560
    og = Image.new("RGB", OG_SIZE, TEAL)
    photo = Image.open(os.path.join(site, "images/rooms/compound-6-lg.webp")).convert("RGB")
    og.paste(cover_crop(photo, photo_w, H), (W - photo_w, 0))
    # soft fade from the teal panel into the photo
    fade = Image.new("L", (90, H))
    for x in range(90):
        ImageDraw.Draw(fade).line([(x, 0), (x, H)], fill=round(255 * (1 - x / 89)))
    og.paste(Image.new("RGB", (90, H), TEAL), (W - photo_w, 0), fade)

    d = ImageDraw.Draw(og)
    mark = draw_mark(84)
    og.paste(mark, (64, 64), mark)
    d.text((166, 80), "Hoy Rooms", font=font("Georgia Bold.ttf", 46), fill=SAND)
    d.text((64, 196), "Furnished rooms", font=font("Georgia Bold.ttf", 58), fill=SAND)
    d.text((64, 262), "for rent in Jigjiga", font=font("Georgia Bold.ttf", 58), fill=SAND)
    body = font("Avenir Next.ttc", 30, index=0)
    d.text((64, 356), "Own doors · Hot water · Bills included", font=font("Avenir Next.ttc", 26, index=0), fill="#cfe0dc")
    d.rounded_rectangle((64, 420, 64 + 300, 420 + 74), radius=37, fill=CLAY)
    d.text((64 + 150, 420 + 37), "From $150 / month", font=font("Avenir Next.ttc", 28, index=2), fill="white", anchor="mm")
    d.text((64, 540), "WhatsApp · 0966 869 416", font=body, fill=SAND)
    og.save(os.path.join(site, "images/og-preview.jpg"), quality=86, optimize=True)


def main(site):
    images = os.path.join(site, "images")
    draw_mark(180).save(os.path.join(images, "apple-touch-icon.png"))
    draw_mark(512).save(os.path.join(images, "icon-512.png"))
    draw_mark(32).save(os.path.join(images, "favicon-32.png"))
    make_og(site)
    for name in ["apple-touch-icon.png", "icon-512.png", "favicon-32.png", "og-preview.jpg"]:
        print(name, os.path.getsize(os.path.join(images, name)) // 1024, "KB")


if __name__ == "__main__":
    main(sys.argv[1])
