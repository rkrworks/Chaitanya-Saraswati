import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CSS_PATH = os.path.join(ROOT, "css", "styles.css")


def parse_color(val):
    val = val.strip()
    if val.startswith("#"):
        h = val.lstrip("#")
        if len(h) == 3:
            h = "".join(c * 2 for c in h)
        return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 1.0)
    m = re.match(r"rgba?\(\s*([0-9.]+)\s*,\s*([0-9.]+)\s*,\s*([0-9.]+)(?:\s*,\s*([0-9.]+))?\s*\)", val)
    if m:
        return (float(m.group(1)), float(m.group(2)), float(m.group(3)), float(m.group(4)) if m.group(4) else 1.0)
    return None


def composite(fg, bg):
    a = fg[3]
    return (
        fg[0] * a + bg[0] * (1 - a),
        fg[1] * a + bg[1] * (1 - a),
        fg[2] * a + bg[2] * (1 - a),
        1.0,
    )


def rel_lum(rgb):
    def ch(v):
        s = v / 255.0
        return s / 12.92 if s <= 0.03928 else ((s + 0.055) / 1.055) ** 2.4
    return 0.2126 * ch(rgb[0]) + 0.7152 * ch(rgb[1]) + 0.0722 * ch(rgb[2])


def contrast(c1, c2):
    l1 = rel_lum(c1)
    l2 = rel_lum(c2)
    hi, lo = max(l1, l2), min(l1, l2)
    return (hi + 0.05) / (lo + 0.05)


def extract_theme_vars(css, selector):
    m = re.search(re.escape(selector) + r"\s*\{([^}]+)\}", css)
    if not m:
        return {}
    vars_dict = {}
    for line in m.group(1).splitlines():
        vm = re.match(r"\s*(--[a-z0-9-]+)\s*:\s*([^;]+);", line)
        if vm:
            c = parse_color(vm.group(2))
            if c:
                vars_dict[vm.group(1)] = c
    return vars_dict


def main():
    css = open(CSS_PATH, encoding="utf-8").read()
    themes = {
        "light": extract_theme_vars(css, '[data-theme="light"]'),
        "dark": extract_theme_vars(css, '[data-theme="dark"]'),
        "high-contrast": extract_theme_vars(css, '[data-theme="high-contrast"]'),
    }
    errors = []

    for name, v in themes.items():
        if not v:
            errors.append(f"Missing theme block for {name}")
            continue
        min_text = 7.0 if name == "high-contrast" else 4.5
        for fg_k, bg_k in [("--ink", "--bg"), ("--ink", "--surface"), ("--ink", "--surface-elevated"), ("--muted", "--bg"), ("--muted", "--surface-elevated"), ("--action", "--bg"), ("--action", "--surface-elevated"), ("--action-ink", "--action"), ("--ok", "--surface-elevated"), ("--warn", "--surface-elevated"), ("--err", "--surface-elevated"), ("--footer-ink", "--footer-bg")]:
            fg = composite(v[fg_k], v[bg_k]) if v[fg_k][3] < 1 else v[fg_k]
            ratio = contrast(fg, v[bg_k])
            if ratio < min_text:
                errors.append(f"{name}: {fg_k} on {bg_k} contrast {ratio:.2f} < {min_text}")

        for border_k, bg_k in [("--line-strong", "--bg"), ("--action", "--bg")]:
            fg = composite(v[border_k], v[bg_k]) if v[border_k][3] < 1 else v[border_k]
            ratio = contrast(fg, v[bg_k])
            if ratio < 3.0:
                errors.append(f"{name}: {border_k} on {bg_k} UI contrast {ratio:.2f} < 3.0")

    if errors:
        print("\n".join(errors), file=sys.stderr)
        sys.exit(1)
    print("WCAG contrast verifier passed across Light, Dark, and High-Contrast themes.")


if __name__ == "__main__":
    main()
