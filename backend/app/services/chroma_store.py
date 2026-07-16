from __future__ import annotations

from dataclasses import dataclass

import chromadb
import numpy as np


@dataclass
class StoredPost:
    id: str
    text: str
    embedding: np.ndarray
    category: str = ""
    category_source: str = "intended"
    cluster_id: int | None = None


class ChromaStore:
    COLLECTION_NAME = "content_posts"

    def __init__(self) -> None:
        # Isolated in-memory client per request — no cross-request collection conflicts.
        self._client = chromadb.EphemeralClient()
        self._posts: list[StoredPost] = []
        self._collection = self._client.get_or_create_collection(
            name=self.COLLECTION_NAME,
            metadata={"hnsw:space": "cosine"},
        )

    def add_post(
        self,
        post_id: str,
        text: str,
        embedding: np.ndarray,
        category: str = "",
        category_source: str = "intended",
    ) -> None:
        self._collection.add(
            ids=[post_id],
            embeddings=[embedding.tolist()],
            documents=[text],
            metadatas=[
                {
                    "post_id": post_id,
                    "category": category,
                    "category_source": category_source,
                }
            ],
        )
        self._posts.append(
            StoredPost(
                id=post_id,
                text=text,
                embedding=embedding,
                category=category,
                category_source=category_source,
            )
        )

    @property
    def posts(self) -> list[StoredPost]:
        return self._posts

    def embeddings_matrix(self) -> np.ndarray:
        if not self._posts:
            return np.empty((0, 0))
        return np.stack([p.embedding for p in self._posts])

    def assign_clusters(self, labels: np.ndarray) -> None:
        for post, label in zip(self._posts, labels):
            post.cluster_id = int(label)

    def query_similar(self, embedding: np.ndarray, n: int = 3) -> list[dict]:
        if not self._posts:
            return []
        results = self._collection.query(
            query_embeddings=[embedding.tolist()],
            n_results=min(n, len(self._posts)),
        )
        items: list[dict] = []
        for doc, meta, dist in zip(
            results["documents"][0],
            results["metadatas"][0],
            results["distances"][0],
        ):
            items.append(
                {
                    "text": doc,
                    "post_id": meta["post_id"],
                    "category": meta.get("category", ""),
                    "distance": dist,
                }
            )
        return items

    def query_by_category(self, category: str, embedding: np.ndarray, n: int = 3) -> list[dict]:
        """Find posts in the same manual category most similar to the given embedding."""
        same_category = [p for p in self._posts if p.category == category]
        if not same_category:
            return []
        return self.query_similar(embedding, n=min(n, len(same_category)))
