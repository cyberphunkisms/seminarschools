#!/usr/bin/env python3
"""Check the production protest browser and OCR toolchain without scraping or publishing."""
from pathlib import Path
from tempfile import TemporaryDirectory
import os

from playwright.sync_api import sync_playwright

from harvest_protests_browser_ocr import ocr_image

with TemporaryDirectory() as directory, sync_playwright() as playwright:
    screenshot = Path(directory) / 'scanner-fixture.png'
    browser = playwright.chromium.launch(headless=True, executable_path=os.getenv('CHROME_EXECUTABLE'))
    try:
        page = browser.new_page(viewport={'width': 1000, 'height': 220})
        page.route("**/*", lambda route: route.abort())
        page.set_content(
            '<main style="font: bold 44px sans-serif; padding: 40px">'
            'Community Arts Meeting<br>January 15 at 7 PM</main>'
        )
        page.screenshot(path=str(screenshot))
    finally:
        browser.close()
    text = ocr_image(screenshot)
    if 'Community Arts Meeting' not in text or 'January 15' not in text:
        raise SystemExit(f'Scanner OCR fixture did not preserve the expected event text: {text!r}')
    print('Chromium screenshot and production Tesseract OCR passed on the local fixture.')
