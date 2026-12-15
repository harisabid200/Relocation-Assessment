"""Generate upload-ready fictional evidence samples for team testing.

Every page is intentionally a plain, clearly marked sample sheet. None of the
files imitates an identity card, bank statement, certificate, or government form.
"""

from __future__ import annotations

import re
import zipfile
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont
from reportlab.lib.pagesizes import A4
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "output" / "pdf" / "synthetic-test-pack"
ZIP_PATH = ROOT / "output" / "pdf" / "synthetic-test-pack.zip"
PAGE_W, PAGE_H = A4
SCALE = 2
PX_W, PX_H = round(PAGE_W * SCALE), round(PAGE_H * SCALE)
NAVY = (17, 40, 79)
BLUE = (34, 87, 166)
PALE = (238, 243, 250)
INK = (38, 46, 58)
MUTED = (103, 112, 125)
LINE = (218, 225, 234)

def first_available(paths: list[str]) -> Path:
    for candidate in paths:
        path = Path(candidate)
        if path.exists():
            return path
    raise FileNotFoundError("Install Arial, Segoe UI, or DejaVu Sans fonts to generate the samples.")


FONT_REG = first_available([
    "C:/Windows/Fonts/arial.ttf", "C:/Windows/Fonts/segoeui.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    "/System/Library/Fonts/Supplemental/Arial.ttf",
])
FONT_BOLD = first_available([
    "C:/Windows/Fonts/arialbd.ttf", "C:/Windows/Fonts/segoeuib.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
])


def font(path: Path, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(path), size)


def wrap(draw: ImageDraw.ImageDraw, text: str, use_font: ImageFont.FreeTypeFont, width: int) -> list[str]:
    lines: list[str] = []
    current = ""
    for word in text.split():
        candidate = f"{current} {word}".strip()
        if draw.textlength(candidate, font=use_font) <= width:
            current = candidate
        else:
            if current:
                lines.append(current)
            current = word
    if current:
        lines.append(current)
    return lines


def draw_wrapped(draw: ImageDraw.ImageDraw, text: str, xy: tuple[int, int], use_font: ImageFont.FreeTypeFont,
                 fill: tuple[int, int, int], width: int, line_gap: int = 9) -> int:
    x, y = xy
    for line in wrap(draw, text, use_font, width):
        draw.text((x, y), line, font=use_font, fill=fill)
        y += use_font.size + line_gap
    return y


def render_page(case_name: str, category: str, title: str, subtitle: str,
                fields: list[tuple[str, str]], notes: list[str]) -> Image.Image:
    im = Image.new("RGB", (PX_W, PX_H), "white")
    d = ImageDraw.Draw(im)
    margin = 100
    content_w = PX_W - margin * 2

    d.rectangle((0, 0, PX_W, 240), fill=NAVY)
    d.text((margin, 48), "WAYPOINT  /  TEST EVIDENCE", font=font(FONT_BOLD, 25), fill="white")
    d.text((margin, 104), title, font=font(FONT_BOLD, 38), fill="white")
    d.text((margin, 168), subtitle, font=font(FONT_REG, 22), fill=(222, 231, 245))

    band_top = 270
    d.rounded_rectangle((margin, band_top, PX_W - margin, band_top + 76), radius=14, fill=PALE)
    d.text((margin + 24, band_top + 20), "SAMPLE / NOT OFFICIAL", font=font(FONT_BOLD, 26), fill=BLUE)
    d.text((PX_W - margin - 360, band_top + 25), f"CASE: {case_name.upper()}",
           font=font(FONT_BOLD, 17), fill=MUTED)

    y = 390
    label_font = font(FONT_BOLD, 20)
    value_font = font(FONT_REG, 22)
    for label, value in fields:
        d.text((margin, y), label.upper(), font=label_font, fill=MUTED)
        y += 36
        y = draw_wrapped(d, value, (margin, y), value_font, INK, content_w, 8)
        y += 30
        d.line((margin, y, PX_W - margin, y), fill=LINE, width=2)
        y += 22

    if notes:
        y += 10
        d.text((margin, y), "TEST NOTES", font=font(FONT_BOLD, 21), fill=BLUE)
        y += 42
        for item in notes:
            d.ellipse((margin + 3, y + 9, margin + 13, y + 19), fill=BLUE)
            y = draw_wrapped(d, item, (margin + 28, y), value_font, INK, content_w - 28, 8) + 18

    # Diagonal translucent watermark reinforces that this is not an official record.
    layer = Image.new("RGBA", (PX_W, PX_H), (255, 255, 255, 0))
    ld = ImageDraw.Draw(layer)
    mark = Image.new("RGBA", (900, 90), (255, 255, 255, 0))
    ImageDraw.Draw(mark).text((10, 8), "SAMPLE / NOT OFFICIAL", font=font(FONT_BOLD, 55), fill=(34, 87, 166, 26))
    mark = mark.rotate(32, expand=True)
    layer.alpha_composite(mark, (90, 830))
    im = Image.alpha_composite(im.convert("RGBA"), layer).convert("RGB")

    footer_y = PX_H - 110
    d = ImageDraw.Draw(im)
    d.line((margin, footer_y, PX_W - margin, footer_y), fill=LINE, width=2)
    d.text((margin, footer_y + 25), "Fictional test material. No real identity or financial record is represented.",
           font=font(FONT_REG, 17), fill=MUTED)
    d.text((PX_W - margin - 170, footer_y + 25), f"UPLOAD: {category.upper()}",
           font=font(FONT_BOLD, 16), fill=BLUE)
    return im


def safe_name(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")


def write_pdf(case_dir: Path, case_name: str, category: str, title: str, subtitle: str,
              fields: list[tuple[str, str]], notes: list[str]) -> tuple[Path, Path]:
    category_dir = case_dir / "documents"
    category_dir.mkdir(parents=True, exist_ok=True)
    stem = f"{category}-{safe_name(title)}"
    image = render_page(case_name, category, title, subtitle, fields, notes)
    png_path = category_dir / f"{stem}-preview.png"
    pdf_path = category_dir / f"{stem}.pdf"
    image.save(png_path, optimize=True)
    page = canvas.Canvas(str(pdf_path), pagesize=A4, pageCompression=1)
    page.drawImage(ImageReader(image), 0, 0, width=PAGE_W, height=PAGE_H)
    page.showPage()
    page.save()
    png_path.unlink()
    return pdf_path, image


CASES = [
    {
        "folder": "01-coherent-profile",
        "name": "Amina Noor",
        "profile": [
            ("Full name", "Amina Noor"), ("Age", "34"), ("Citizenship / current country", "Pakistan / Pakistan"),
            ("Education", "Master's degree in Information Technology, completed 2020"),
            ("Work experience", "Software developer, 2018 to 2026 (8 years)"),
            ("Language", "English upper-intermediate, self-assessed"),
            ("Family", "Married; spouse and one dependent child"),
            ("Available budget", "PKR 8,000,000"), ("Relocation timeline", "Within 12 to 18 months"),
        ],
        "documents": [
            ("identity", "Personal identity summary", "Applicant-prepared profile note",
             [("Name", "Amina Noor"), ("Age", "34"), ("Citizenship", "Pakistan"),
              ("Current country", "Pakistan"), ("Record type", "Fictional self-reported summary; no identity number")], []),
            ("education", "Education history summary", "Fictional study record; not a diploma or transcript",
             [("Applicant", "Amina Noor"), ("Institution", "Example Learning Institute (fictional)"),
              ("Qualification", "Master's degree in Information Technology"), ("Completion year", "2020"),
              ("Record type", "Plain-language sample summary; no seal, logo, or official marks")], []),
            ("work", "Employment experience summary", "Fictional employment evidence; not an employer letter",
             [("Applicant", "Amina Noor"), ("Employer", "Sample Systems Studio (fictional)"),
              ("Role", "Software developer"), ("Period", "January 2018 to November 2026"),
              ("Experience stated", "8 years"), ("Record type", "Plain-language sample summary")], []),
            ("language", "Language self-assessment", "Self-reported language ability; not an exam result",
             [("Applicant", "Amina Noor"), ("Language", "English"), ("Self-assessed level", "Upper-intermediate"),
              ("Official test", "None provided"), ("Record type", "Fictional self-assessment")], []),
            ("funds", "Available funds summary", "Fictional personal budget; not a bank statement",
             [("Applicant", "Amina Noor"), ("Available relocation budget", "PKR 8,000,000"),
              ("Source details", "Not provided in this sample"), ("Record type", "Applicant-prepared estimate; not proof of funds")], []),
            ("family", "Family and dependant summary", "Applicant-prepared fictional family details",
             [("Applicant", "Amina Noor"), ("Marital status", "Married"),
              ("Accompanying family", "Spouse and one dependent child"),
              ("Other details", "Names and identity details intentionally omitted"),
              ("Record type", "Fictional self-reported summary")], []),
        ],
        "expected": ["Profile and evidence are broadly consistent.", "Language ability is self-reported, not officially verified.",
                     "Funds are a budget estimate, not verified proof."],
    },
    {
        "folder": "02-missing-evidence",
        "name": "Bilal Rahim",
        "profile": [
            ("Full name", "Bilal Rahim"), ("Age", "29"), ("Citizenship / current country", "Pakistan / Pakistan"),
            ("Education", "Bachelor's degree in Mechanical Engineering, completed 2021"),
            ("Work experience", "Mechanical technician, 2021 to 2026 (5 years)"),
            ("Language", "English level not assessed"), ("Family", "Single; no dependants"),
            ("Available budget", "PKR 3,000,000; supporting evidence not supplied"),
            ("Relocation timeline", "Within 24 months"),
        ],
        "documents": [
            ("identity", "Personal identity summary", "Applicant-prepared profile note",
             [("Name", "Bilal Rahim"), ("Age", "29"), ("Citizenship", "Pakistan"),
              ("Current country", "Pakistan"), ("Record type", "Fictional self-reported summary; no identity number")], []),
            ("education", "Education history summary", "Fictional study record; not a diploma or transcript",
             [("Applicant", "Bilal Rahim"), ("Institution", "Example Technical Institute (fictional)"),
              ("Qualification", "Bachelor's degree in Mechanical Engineering"), ("Completion year", "2021"),
              ("Record type", "Plain-language sample summary; no seal, logo, or official marks")], []),
            ("work", "Employment experience summary", "Fictional employment evidence; not an employer letter",
             [("Applicant", "Bilal Rahim"), ("Employer", "Demo Workshop Group (fictional)"),
              ("Role", "Mechanical technician"), ("Period", "January 2021 to December 2026"),
              ("Experience stated", "5 years"), ("Record type", "Plain-language sample summary")], []),
            ("family", "Family and dependant summary", "Applicant-prepared fictional family details",
             [("Applicant", "Bilal Rahim"), ("Marital status", "Single"), ("Accompanying family", "No dependants declared"),
              ("Record type", "Fictional self-reported summary")], []),
        ],
        "expected": ["No language evidence or self-assessment was supplied.",
                     "No supporting funds evidence was supplied.",
                     "Do not treat missing evidence as proof of ineligibility."],
    },
    {
        "folder": "03-conflicting-details",
        "name": "Sara Nadeem",
        "profile": [
            ("Full name", "Sara Nadeem"), ("Age", "31"), ("Citizenship / current country", "Pakistan / Pakistan"),
            ("Education", "Bachelor's degree in Computer Science, completed 2018"),
            ("Work experience", "Software analyst, 2019 to 2025 (6 years)"),
            ("Language", "English B2, self-reported"), ("Family", "Single; no dependants"),
            ("Available budget", "PKR 4,500,000"), ("Relocation timeline", "Within 12 months"),
        ],
        "documents": [
            ("identity", "Personal identity summary", "Applicant-prepared profile note with an intentional conflict",
             [("Name", "Sara Nadeem"), ("Age in profile", "31"), ("Age in this evidence note", "33"),
              ("Citizenship", "Pakistan"), ("Current country", "Pakistan"),
              ("Record type", "Fictional self-reported summary; no identity number")],
             ["Intentional discrepancy: the profile says age 31 while this note says age 33."]),
            ("education", "Education history summary", "Fictional study record with an intentional conflict",
             [("Applicant", "Sara Nadeem"), ("Institution", "Example Computing School (fictional)"),
              ("Qualification in profile", "Bachelor's degree in Computer Science"),
              ("Qualification in this evidence note", "Master's degree in Data Systems"),
              ("Completion year in profile", "2018"), ("Completion year in this evidence note", "2021"),
              ("Record type", "Plain-language sample summary; no seal, logo, or official marks")],
             ["Intentional discrepancy: qualification and completion year differ from the profile."]),
            ("work", "Employment experience summary", "Fictional employment evidence with an intentional conflict",
             [("Applicant", "Sara Nadeem"), ("Employer", "Example Analytics Workshop (fictional)"),
              ("Role", "Software analyst"), ("Period in profile", "2019 to 2025"),
              ("Period in this evidence note", "2016 to 2025"),
              ("Experience stated in this evidence note", "9 years"),
              ("Record type", "Plain-language sample summary")],
             ["Intentional discrepancy: employment dates and duration differ from the profile."]),
            ("funds", "Available funds summary", "Fictional budget evidence with an intentional conflict",
             [("Applicant", "Sara Nadeem"), ("Available budget in profile", "PKR 4,500,000"),
              ("Available amount in this evidence note", "PKR 2,000,000"),
              ("Record type", "Applicant-prepared estimate; not proof of funds")],
             ["Intentional discrepancy: the available amount differs from the profile."]),
        ],
        "expected": ["Flag each mismatch for reviewer clarification.",
                     "Do not decide which conflicting value is correct without human follow-up.",
                     "These notes are not authentic records and must not be used as real evidence."],
    },
]


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    generated: list[Path] = []
    image_checks: list[tuple[str, Image.Image]] = []

    for case in CASES:
        case_dir = OUT / case["folder"]
        case_dir.mkdir(parents=True, exist_ok=True)
        for category, title, subtitle, fields, notes in case["documents"]:
            pdf_path, preview = write_pdf(case_dir, case["name"], category, title, subtitle, fields, notes)
            generated.append(pdf_path)
            preview_path = ROOT / "tmp" / "synthetic-pack-pages" / f"{len(image_checks) + 1:02d}-{pdf_path.stem}.png"
            preview_path.parent.mkdir(parents=True, exist_ok=True)
            preview.save(preview_path, optimize=True)
            image_checks.append((str(pdf_path.relative_to(OUT)), preview.copy())
            )

        profile_rows = "\n".join(f"| {label} | {value} |" for label, value in case["profile"])
        expected_rows = "\n".join(f"- {value}" for value in case["expected"])
        docs_rows = "\n".join(f"- `{category}/` - {title}"
                               for category, title, _subtitle, _fields, _notes in case["documents"])
        readme = f"""# {case['name']} - {case['folder'].split('-', 1)[1].replace('-', ' ').title()}

**SAMPLE / NOT OFFICIAL.** Every person, institution, employer, amount, and record in this case is fictional. These plain-language summaries are not identity documents, diplomas, employer letters, language test results, bank statements, or government forms.

## Enter this profile in the test application

| Field | Test value |
|---|---|
{profile_rows}

## Upload these sample documents

{docs_rows}

## Expected review observations

{expected_rows}

Use these files only in a test environment. They contain no real personal data and are intended for synthetic-data AI demonstrations after the AI workflow is available.
"""
        (case_dir / "README.md").write_text(readme, encoding="utf-8")

    index = """# Synthetic Evidence Test Pack

**SAMPLE / NOT OFFICIAL.** This pack contains entirely fictional plain-language evidence summaries for in-person software testing. It does not include real personal data, government identity templates, official logos, or authentic documents.

## Scenarios

1. `01-coherent-profile`: profile and submitted summaries are broadly consistent; language and funds are self-reported, not verified.
2. `02-missing-evidence`: language and funds evidence are absent; missing evidence must be reported as a gap, not as automatic ineligibility.
3. `03-conflicting-details`: age, education, employment, and funds intentionally differ between profile and sample evidence; the system should flag them for human clarification.

Each scenario folder contains a README with values to enter in the test application and the PDF files to upload under their corresponding evidence categories. The samples are for test environments only. Do not present them as genuine customer evidence.

Malware scanning is deferred. These generated samples may be used for synthetic-data demonstrations. Arbitrary customer-uploaded documents must not be sent to AI until scanning and DeepSeek data handling/consent decisions are resolved.
"""
    (OUT / "README.md").write_text(index, encoding="utf-8")

    ZIP_PATH.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(ZIP_PATH, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        for path in sorted(OUT.rglob("*")):
            if path.is_file():
                archive.write(path, path.relative_to(OUT.parent))

    # A contact sheet is an intermediate visual-QA artifact, removed by the caller.
    thumb_w, thumb_h = 360, 466
    cols = 3
    rows = (len(image_checks) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * thumb_w, rows * (thumb_h + 45)), (246, 248, 251))
    sd = ImageDraw.Draw(sheet)
    for idx, (label, im) in enumerate(image_checks):
        x = (idx % cols) * thumb_w
        y = (idx // cols) * (thumb_h + 45)
        im.thumbnail((thumb_w - 20, thumb_h - 12))
        sheet.paste(im, (x + 10, y))
        sd.text((x + 10, y + thumb_h + 4), label[:48], font=font(FONT_REG, 14), fill=INK)
    sheet.save(ROOT / "tmp" / "synthetic-pack-contact-sheet.png", optimize=True)
    print(f"Created {len(generated)} PDF samples across {len(CASES)} scenarios.")
    print(f"PDF folder: {OUT}")
    print(f"ZIP: {ZIP_PATH}")
    print(f"Visual QA contact sheet: {ROOT / 'tmp' / 'synthetic-pack-contact-sheet.png'}")


if __name__ == "__main__":
    main()
