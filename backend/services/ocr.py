"""
OCR Service
===========
Uses EasyOCR to extract text from a base64-encoded image.

EasyOCR is loaded lazily (first call) so it does not slow down
the initial application startup if only text requests are made.
"""

import base64
import io
import numpy as np
from PIL import Image

_reader = None   # EasyOCR Reader instance (lazy-loaded)


def _get_reader():
    """Return a cached EasyOCR Reader; create it on first call."""
    global _reader
    if _reader is None:
        import easyocr                          # import here to keep startup fast
        _reader = easyocr.Reader(
            ["en"],
            gpu=False,                          # set True if CUDA is available
            verbose=False,
        )
    return _reader


def extract_text_from_base64(image_b64: str) -> str:
    """
    Decode a base64 image string, run EasyOCR, and return the
    concatenated text as a single string.

    Parameters
    ----------
    image_b64 : str
        Raw base64 string (no data-URL prefix).

    Returns
    -------
    str
        Extracted text, lines joined by newlines.
    """
    # 1. Decode base64 → bytes → PIL Image
    try:
        img_bytes = base64.b64decode(image_b64)
        pil_image = Image.open(io.BytesIO(img_bytes)).convert("RGB")
    except Exception as exc:
        raise ValueError(f"Could not decode image: {exc}") from exc

    # 2. Convert to numpy array (EasyOCR expects HxWxC uint8)
    img_array = np.array(pil_image)

    # 3. Run OCR
    reader  = _get_reader()
    results = reader.readtext(img_array, detail=0, paragraph=True)

    # 4. Join detected text blocks
    return "\n".join(results)
