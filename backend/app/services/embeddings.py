from __future__ import annotations

import io
from functools import lru_cache

import numpy as np
import torch
from PIL import Image
from transformers import CLIPModel, CLIPProcessor


@lru_cache(maxsize=1)
def _load_clip():
    model_name = "openai/clip-vit-base-patch32"
    processor = CLIPProcessor.from_pretrained(model_name)
    model = CLIPModel.from_pretrained(model_name)
    model.eval()
    return processor, model


def _normalize(embedding: torch.Tensor) -> torch.Tensor:
    return embedding / embedding.norm(dim=-1, keepdim=True)


def embed_text(text: str) -> np.ndarray:
    processor, model = _load_clip()
    inputs = processor(text=[text], return_tensors="pt", truncation=True, max_length=77)
    with torch.no_grad():
        features = model.get_text_features(**inputs)
        features = _normalize(features)
    return features.numpy().flatten()


def embed_image(image_bytes: bytes) -> np.ndarray:
    processor, model = _load_clip()
    image = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    inputs = processor(images=image, return_tensors="pt")
    with torch.no_grad():
        features = model.get_image_features(**inputs)
        features = _normalize(features)
    return features.numpy().flatten()


def embed_post_pair(text: str, image_bytes: bytes) -> np.ndarray:
    text_emb = embed_text(text)
    image_emb = embed_image(image_bytes)
    combined = (text_emb + image_emb) / 2.0
    norm = np.linalg.norm(combined)
    if norm > 0:
        combined = combined / norm
    return combined.astype(np.float32)
