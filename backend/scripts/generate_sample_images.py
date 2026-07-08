#!/usr/bin/env python3
"""Generate placeholder sample images for the demo dataset."""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parent.parent / "app" / "sample_data"

SAMPLES = [
    ("team-celebration.png", "#2d6a4f", "Team Win"),
    ("hiring.png", "#40916c", "Hiring"),
    ("team-lunch.png", "#52b788", "Culture"),
    ("product-dashboard.png", "#1b4332", "Product"),
    ("founder-rest.png", "#74c69d", "Wellness"),
    ("growth-chart.png", "#95d5b2", "Growth"),
    ("team-spotlight.png", "#b7e4c7", "People"),
    ("plg-tip.png", "#081c15", "PLG"),
    ("offsite.png", "#344e41", "Offsite"),
    ("metrics.png", "#588157", "Metrics"),
]


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for filename, color, label in SAMPLES:
        img = Image.new("RGB", (400, 300), color)
        draw = ImageDraw.Draw(img)
        draw.rectangle([20, 20, 380, 280], outline="#ffffff", width=3)
        draw.text((40, 130), label, fill="#ffffff")
        img.save(OUT / filename)
        print(f"Created {filename}")


if __name__ == "__main__":
    main()
