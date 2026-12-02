"""Build one static page per live creator from person.html.

Why: person.html ships with placeholder content that JavaScript swaps in
after load. Link previews (WhatsApp, X, Instagram) never run JavaScript,
so every shared link showed the placeholder creator. These pages carry the
right name, photo and preview tags in the HTML itself.

Run from the site folder:  py tools/build_person_pages.py
Writes <slug>.html and assets/og/<slug>.jpg (1200x630 preview image).
"""
import html
import json
import os
import re

from PIL import Image, ImageDraw, ImageFont, ImageOps

SITE = "https://www.parasocials.co"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INK, IVORY, LIME = (23, 29, 20), (245, 242, 232), (201, 237, 66)

PAGES = {
    # slug: (data id, preview description)
    "sreemukhi": ("sreemukhi", "Talk to the AI voice of Sreemukhi in Telugu, Hindi or English. Made with her permission."),
    "swaroop": ("swaroop", "Talk to the AI voice of Swaroop in Telugu, Hindi or English. Made with his permission."),
    "bhagyashree-mote": ("bhagyashree-mote", "Talk to the AI voice of Bhagyashree Mote in Marathi, Hindi or English. Made with her permission."),
    "brahmanandam": ("brahmanandam", "Talk to the AI voice of Brahmanandam in Telugu, English or Hindi. Made with his permission."),
    "vaishnavi-chaitanya": ("vaishnavi-chaitanya", "Talk to the AI voice of Vaishnavi Chaitanya in Telugu, English or Hindi. Made with her permission."),
    "hebah-patel": ("hebah-patel", "Talk to the AI voice of Hebah Patel in English, Hindi or Telugu. Made with her permission."),
}

# Photos used under a licence that asks for credit, shown under the call button.
PHOTO_CREDITS = {
    "brahmanandam": 'Photo: <a href="https://commons.wikimedia.org/wiki/File:Brahmanandam_at_ANR_Awards.png" rel="noopener">Bollywood Hungama</a>, <a href="https://creativecommons.org/licenses/by/3.0/" rel="noopener">CC BY 3.0</a>',
    "vaishnavi-chaitanya": 'Photo: <a href="https://commons.wikimedia.org/wiki/File:Vaishnavi_Chaitanya_2023.jpg" rel="noopener">OHRA Filminfo</a>, <a href="https://creativecommons.org/licenses/by/3.0/" rel="noopener">CC BY 3.0</a>',
}


def creators() -> dict:
    src = open(os.path.join(ROOT, "creators-data.js"), encoding="utf-8").read()
    body = src[src.index("{"): src.rindex("}") + 1]
    return json.loads(body)


def og_image(photo: str, name: str, out: str) -> None:
    W, H = 1200, 630
    img = Image.new("RGB", (W, H), INK)
    p = ImageOps.exif_transpose(Image.open(photo)).convert("RGB")
    pw = 520
    p = ImageOps.fit(p, (pw, H), centering=(0.5, 0.2))
    img.paste(p, (W - pw, 0))
    d = ImageDraw.Draw(img)
    font = os.path.join(ROOT, "assets", "brand", "bricolage-grotesque-600.ttf")
    big = ImageFont.truetype(font, 78)
    mid = ImageFont.truetype(font, 34)
    small = ImageFont.truetype(font, 28)
    x = 64
    d.rounded_rectangle((x, 70, x + 250, 118), radius=24, fill=LIME)
    d.text((x + 22, 76), "AI VOICE CALL", font=small, fill=INK)
    first = name.split(" ")[0]
    d.text((x, 170), "Talk to", font=big, fill=IVORY)
    d.text((x, 262), first, font=big, fill=LIME)
    d.text((x, 390), "Hear back, in your language.", font=mid, fill=IVORY)
    d.text((x, 540), "parasocials.co", font=small, fill=(245, 242, 232, 160))
    d.text((x, 500), f"AI persona · not the real {first}", font=small, fill=(180, 180, 170))
    os.makedirs(os.path.dirname(out), exist_ok=True)
    img.save(out, "JPEG", quality=86, optimize=True)


def main() -> None:
    people = creators()
    tpl = open(os.path.join(ROOT, "person.html"), encoding="utf-8").read()
    for slug, (pid, desc) in PAGES.items():
        p = people[pid]
        name, bio, photo = p["name"], p["bio"], p["photo"]
        first = name.split(" ")[0]
        og_image(os.path.join(ROOT, "assets", photo), name, os.path.join(ROOT, "assets", "og", f"{slug}.jpg"))
        s = tpl
        title = f"Talk to {first} · Parasocials"
        e = html.escape
        meta = (
            f'<link rel="canonical" href="{SITE}/{slug}">'
            f'<meta property="og:type" content="website"><meta property="og:site_name" content="Parasocials">'
            f'<meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(desc)}">'
            f'<meta property="og:url" content="{SITE}/{slug}"><meta property="og:image" content="{SITE}/assets/og/{slug}.jpg">'
            f'<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">'
            f'<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="{e(title)}">'
            f'<meta name="twitter:description" content="{e(desc)}"><meta name="twitter:image" content="{SITE}/assets/og/{slug}.jpg">'
        )
        s = re.sub(r'<meta name="description" content="[^"]*">', f'<meta name="description" content="{e(desc)}">' + meta, s, count=1)
        s = re.sub(r"<title>.*?</title>", f"<title>{e(title)}</title>", s, count=1)
        # Relative asset paths break under /<slug>; make them absolute.
        s = re.sub(r'(href|src)="\./', r'\1="/', s)
        s = s.replace('src="/assets/creators/nirupam.jpeg" alt="Nirupam Paritala portrait"',
                      f'src="/assets/{photo}" alt="{e(name)} portrait"')
        s = s.replace("<h1 data-person-name>Nirupam Paritala</h1>", f"<h1 data-person-name>{e(name)}</h1>")
        s = s.replace("data-person-bio>Actor &amp; Producer</p>", f"data-person-bio>{e(bio)}</p>")
        s = s.replace('href="/checkout.html?id=nirupam-paritala"', f'href="/checkout.html?id={pid}"')
        if slug in PHOTO_CREDITS:
            fp = '<p class="fine-print">An AI version of the creator, not a live call.<br></p>'
            assert fp in s, slug
            s = s.replace(fp, fp[:-4] + PHOTO_CREDITS[slug] + "</p>")
        assert "nirupam" not in s.lower(), slug
        open(os.path.join(ROOT, f"{slug}.html"), "w", encoding="utf-8", newline="\n").write(s)
        print("wrote", f"{slug}.html", f"assets/og/{slug}.jpg")


if __name__ == "__main__":
    main()
