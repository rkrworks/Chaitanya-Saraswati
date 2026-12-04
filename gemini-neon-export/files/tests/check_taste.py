import colorsys
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CSS_PATH = os.path.join(ROOT, "css", "styles.css")


def hex_to_hue(hex_str):
    h = hex_str.lstrip("#")
    if len(h) == 3:
        h = "".join(c * 2 for c in h)
    r, g, b = int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0
    hue, lit, sat = colorsys.rgb_to_hls(r, g, b)
    return hue * 360.0, sat


def is_violet_hue(hue_deg, sat):
    return sat > 0.12 and 245.0 <= hue_deg <= 315.0


def main():
    css = open(CSS_PATH, encoding="utf-8").read()
    errors = []

    for m in re.finditer(r"#[0-9a-fA-F]{3,6}\b", css):
        hx = m.group(0)
        if len(hx) in (4, 7):
            hue, sat = hex_to_hue(hx)
            if is_violet_hue(hue, sat):
                errors.append(f"Violet/lavender hex detected: {hx} (hue={hue:.1f})")

    for m in re.finditer(r"hsla?\(\s*([0-9.]+)\s*,\s*([0-9.]+)%", css):
        hue = float(m.group(1))
        sat = float(m.group(2)) / 100.0
        if is_violet_hue(hue, sat):
            errors.append(f"Violet/lavender hsl detected: {m.group(0)}")

    for m in re.finditer(r"oklch\([^)]*\s([0-9.]+)\s*\)", css):
        hue = float(m.group(1))
        if 260.0 <= hue <= 325.0:
            errors.append(f"Violet/lavender oklch detected: {m.group(0)}")

    if "--reader-size: 16px;" not in css:
        errors.append("Default body font-size must be >= 16px (--reader-size: 16px)")

    for cls in [".icon-btn", ".btn", ".btn--sm", ".tab-btn", ".select-input", ".back-to-top"]:
        block = re.search(re.escape(cls) + r"\s*\{([^}]+)\}", css)
        if not block:
            errors.append(f"Missing CSS rule for {cls}")
            continue
        mh = re.search(r"min-height:\s*(\d+)px", block.group(1))
        if not mh or int(mh.group(1)) < 44:
            errors.append(f"{cls} min-height must be >= 44px")

    if errors:
        print("\n".join(errors), file=sys.stderr)
        sys.exit(1)
    print("Taste Skill CSS linter passed: zero violet/lavender, >= 16px body, >= 44px tap targets.")


if __name__ == "__main__":
    main()
