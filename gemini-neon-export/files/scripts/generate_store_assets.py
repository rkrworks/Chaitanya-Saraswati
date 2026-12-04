import io
import os
import struct
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def draw_mark(size, maskable=False, rounded=True):
    scale = 4
    S = size * scale
    bg = (24, 17, 21, 255)
    light = (255, 255, 255, 255)
    magenta = (255, 77, 151, 255)
    img = Image.new("RGBA", (S, S), (24, 17, 21, 0 if rounded else 255))
    draw = ImageDraw.Draw(img)
    if rounded and not maskable:
        r = int(S * 7 / 32)
        draw.rounded_rectangle([0, 0, S - 1, S - 1], radius=r, fill=bg)
    else:
        draw.rectangle([0, 0, S - 1, S - 1], fill=bg)
    pad = 0.16 if maskable else 0.0
    def px(u):
        return (pad + (1 - 2 * pad) * (u / 32.0)) * S
    sw = max(2, int((1.75 / 32.0) * (1 - 2 * pad) * S))
    def rpoly(pts, color):
        draw.line(pts + [pts[0]], fill=color, width=sw, joint="curve")
        for x, y in pts:
            r2 = sw // 2
            draw.ellipse([x - r2, y - r2, x + r2, y + r2], fill=color)
    rpoly([(px(8), px(22)), (px(8), px(10.5)), (px(15.5), px(10.5)), (px(15.5), px(22))], light)
    rpoly([(px(24), px(22)), (px(24), px(10.5)), (px(16.5), px(10.5)), (px(16.5), px(22))], magenta)
    cx, cy, cr = px(16), px(7), (1.9 / 32.0) * (1 - 2 * pad) * S
    draw.ellipse([cx - cr, cy - cr, cx + cr, cy + cr], fill=magenta)
    return img.resize((size, size), Image.Resampling.LANCZOS)


def write_icns(base_img, out_path):
    entries = [("ic07", 128), ("ic08", 256), ("ic09", 512)]
    chunks = []
    for code, sz in entries:
        buf = io.BytesIO()
        base_img.resize((sz, sz), Image.Resampling.LANCZOS).save(buf, format="PNG")
        data = buf.getvalue()
        chunks.append(code.encode("ascii") + struct.pack(">I", 8 + len(data)) + data)
    total_len = 8 + sum(len(c) for c in chunks)
    with open(out_path, "wb") as f:
        f.write(b"icns" + struct.pack(">I", total_len))
        for c in chunks:
            f.write(c)


def main():
    store_android = os.path.join(ROOT, "store-assets", "android")
    store_ios = os.path.join(ROOT, "store-assets", "ios")
    tauri_icons = os.path.join(ROOT, "apps", "desktop", "src-tauri", "icons")
    android_res = os.path.join(ROOT, "apps", "mobile", "android", "app", "src", "main", "res")
    for d in (store_android, store_ios, tauri_icons):
        os.makedirs(d, exist_ok=True)

    icon_512 = draw_mark(512, maskable=False, rounded=True)
    icon_1024 = draw_mark(1024, maskable=False, rounded=False)
    icon_512.save(os.path.join(store_android, "play-icon-512.png"))
    icon_1024.save(os.path.join(store_ios, "AppIcon-1024.png"))

    splash = Image.new("RGBA", (2732, 2732), (255, 255, 255, 255))
    center_icon = draw_mark(512, maskable=False, rounded=True)
    splash.paste(center_icon, ((2732 - 512) // 2, (2732 - 512) // 2), center_icon)
    splash.save(os.path.join(ROOT, "store-assets", "splash-2732x2732.png"))

    fg = Image.new("RGBA", (1024, 500), (18, 14, 16, 255))
    fg.paste(center_icon.resize((240, 240), Image.Resampling.LANCZOS), (392, 130), center_icon.resize((240, 240), Image.Resampling.LANCZOS))
    fg.save(os.path.join(store_android, "feature-graphic-1024x500.png"))

    assets_dir = os.path.join(ROOT, "assets")
    icon_512.resize((180, 180), Image.Resampling.LANCZOS).save(os.path.join(assets_dir, "apple-touch-icon.png"))
    icon_512.resize((192, 192), Image.Resampling.LANCZOS).save(os.path.join(assets_dir, "icon-192.png"))
    icon_512.save(os.path.join(assets_dir, "icon-512.png"))
    draw_mark(512, maskable=True, rounded=False).save(os.path.join(assets_dir, "icon-maskable-512.png"))

    for dens, px in [("mdpi", 108), ("hdpi", 162), ("xhdpi", 216), ("xxhdpi", 324), ("xxxhdpi", 432)]:
        d = os.path.join(android_res, f"mipmap-{dens}")
        os.makedirs(d, exist_ok=True)
        draw_mark(px, maskable=True, rounded=False).save(os.path.join(d, "ic_launcher_foreground.png"))

    icon_512.resize((32, 32), Image.Resampling.LANCZOS).save(os.path.join(tauri_icons, "32x32.png"))
    icon_512.resize((128, 128), Image.Resampling.LANCZOS).save(os.path.join(tauri_icons, "128x128.png"))
    icon_512.resize((256, 256), Image.Resampling.LANCZOS).save(os.path.join(tauri_icons, "128x128@2x.png"))
    icon_512.save(os.path.join(tauri_icons, "icon.ico"), sizes=[(16, 16), (32, 32), (48, 48), (128, 128), (256, 256)])
    write_icns(icon_1024, os.path.join(tauri_icons, "icon.icns"))
    print("Generated all Store, Android mipmap, iOS AppIcon, Splash, Windows ICO, and macOS ICNS assets.")


if __name__ == "__main__":
    main()
