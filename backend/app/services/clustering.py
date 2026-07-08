from __future__ import annotations

import numpy as np
from sklearn.cluster import KMeans


def cluster_embeddings(
    embeddings: np.ndarray,
    n_clusters: int | None = None,
) -> tuple[np.ndarray, np.ndarray]:
    """Return cluster labels and centroids for the given embeddings."""
    n_samples = embeddings.shape[0]
    if n_samples == 0:
        return np.array([]), np.empty((0, embeddings.shape[1] if embeddings.ndim == 2 else 0))

    k = n_clusters or min(5, max(2, n_samples // 3))
    k = min(k, n_samples)

    if k <= 1:
        labels = np.zeros(n_samples, dtype=int)
        centroids = embeddings.mean(axis=0, keepdims=True)
        return labels, centroids

    kmeans = KMeans(n_clusters=k, random_state=42, n_init=10)
    labels = kmeans.fit_predict(embeddings)
    return labels, kmeans.cluster_centers_


def cosine_similarity(a: np.ndarray, b: np.ndarray) -> float:
    denom = np.linalg.norm(a) * np.linalg.norm(b)
    if denom == 0:
        return 0.0
    return float(np.dot(a, b) / denom)


def label_cluster(post_texts: list[str], max_chars: int = 80) -> str:
    if not post_texts:
        return "Unlabeled cluster"
    shortest = min(post_texts, key=len)
    snippet = shortest.strip().replace("\n", " ")
    if len(snippet) > max_chars:
        snippet = snippet[: max_chars - 3] + "..."
    return snippet or "Content cluster"
