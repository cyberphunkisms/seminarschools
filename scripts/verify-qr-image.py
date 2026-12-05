#!/usr/bin/env python3
"""Decode the actual image bytes; compare the payload exactly with the URL."""
import argparse,sys
from PIL import Image
from pdf_qr import decode
p=argparse.ArgumentParser();p.add_argument('image');p.add_argument('expected');a=p.parse_args()
values=[r.text for r in decode(Image.open(a.image))]
if values != [a.expected]:
    print('QR IMAGE CHECK FAILED',repr(values),file=sys.stderr);sys.exit(1)
print('QR IMAGE CHECK PASSED',a.expected)
