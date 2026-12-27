#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "onnxruntime", "opencv-python-headless", "pillow"]
# ///
"""Makes the depth map of each cover: near things light, far things dark.

The reader moves the photograph through it (components/article/CoverDepthCanvas.tsx).
A map goes in the `images` bucket as `depth/<name of the cover>.webp`; a cover
without one is shown flat.

    uv run scripts/cover-depth.py covers/*.webp --out depth --model model.onnx

The model is Depth Anything V2 Small (Apache 2.0), about 95 MB:
https://huggingface.co/onnx-community/depth-anything-v2-small/resolve/main/onnx/model.onnx
"""

import argparse
import io
from pathlib import Path

import cv2
import numpy as np
import onnxruntime as ort
from PIL import Image

MEAN = np.array([0.485, 0.456, 0.406], np.float32)
DEVIATION = np.array([0.229, 0.224, 0.225], np.float32)
MODEL_SIZE = (770, 518)
WORK_SIZE = (1152, 768)
MAP_SIZE = (576, 384)
MAX_BYTES = 8000


def follow_edges(guide: np.ndarray, depth: np.ndarray, radius: int, eps: float) -> np.ndarray:
    """A guided filter: lays the coarse depth along the photograph's own edges."""

    def blur(image: np.ndarray) -> np.ndarray:
        return cv2.boxFilter(image, -1, (2 * radius + 1,) * 2, borderType=cv2.BORDER_REFLECT)

    mean_guide, mean_depth = blur(guide), blur(depth)
    a = (blur(guide * depth) - mean_guide * mean_depth) / (
        blur(guide * guide) - mean_guide * mean_guide + eps
    )
    return blur(a) * guide + blur(mean_depth - a * mean_guide)


def disc(size: int) -> np.ndarray:
    return cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (size, size))


def depth_map(cover: Image.Image, session: ort.InferenceSession) -> Image.Image:
    pixels = np.asarray(cover.resize(MODEL_SIZE, Image.BICUBIC), np.float32) / 255
    pixels = ((pixels - MEAN) / DEVIATION).transpose(2, 0, 1)[None]
    depth = session.run(None, {session.get_inputs()[0].name: pixels})[0].squeeze()
    depth = depth.astype(np.float32)

    low, high = np.percentile(depth, [1, 99])
    depth = np.clip((depth - low) / (high - low + 1e-6), 0, 1)
    depth = cv2.resize(depth, WORK_SIZE, interpolation=cv2.INTER_CUBIC).clip(0, 1)
    guide = np.asarray(cover.convert("L").resize(WORK_SIZE, Image.LANCZOS), np.float32) / 255
    depth = np.clip(follow_edges(guide, depth, 5, 1e-3), 0, 1)

    # The model's edges are ramps that start inside a face. Make each a step just
    # outside the silhouette, so a figure moves whole and noses stay straight.
    near, far = cv2.dilate(depth, disc(17)), cv2.erode(depth, disc(17))
    span = near - far
    step = np.where(depth - far > 0.12 * span, near, far)
    edge = np.clip((span - 0.06) / 0.10, 0, 1)
    depth = cv2.dilate(depth * (1 - edge) + step * edge, disc(9))

    depth = cv2.medianBlur((depth * 255).astype(np.uint8), 5).astype(np.float32) / 255
    depth = cv2.GaussianBlur(depth, (0, 0), 2.2)
    depth = cv2.resize(depth, MAP_SIZE, interpolation=cv2.INTER_AREA)
    return Image.fromarray((np.clip(depth, 0, 1) * 255 + 0.5).astype(np.uint8))


def encode(image: Image.Image) -> bytes:
    data = b""
    for quality in (92, 86, 80, 70, 60, 50):
        buffer = io.BytesIO()
        image.save(buffer, "WEBP", quality=quality, method=6)
        data = buffer.getvalue()
        if len(data) < MAX_BYTES:
            break
    return data


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("covers", nargs="+", type=Path)
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--model", required=True, type=Path)
    options = parser.parse_args()

    session = ort.InferenceSession(str(options.model), providers=["CPUExecutionProvider"])
    options.out.mkdir(parents=True, exist_ok=True)
    for path in options.covers:
        with Image.open(path) as cover:
            data = encode(depth_map(cover.convert("RGB"), session))
        target = options.out / f"{path.stem}.webp"
        target.write_bytes(data)
        print(target, len(data))


if __name__ == "__main__":
    main()
