"use client";

import { useEffect, useRef, useState } from "react";
import type { PostEntry } from "@/lib/types";

export const RECOMMENDED_POSTS = 10;
export const OPTIMAL_POSTS = 30;

function newPost(): PostEntry {
  return {
    id: crypto.randomUUID(),
    linkedinUrl: "",
    text: "",
    previewUrl: null,
    fetchStatus: "idle",
    fetchError: null,
    tag: null,
    tagStatus: "idle",
  };
}

function createRecommendedPosts(): PostEntry[] {
  return Array.from({ length: RECOMMENDED_POSTS }, () => newPost());
}

function isPostUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    // Mirror backend: allow bare LinkedIn hosts without an explicit scheme.
    const withScheme = trimmed.includes("://") ? trimmed : `https://${trimmed}`;
    const host = new URL(withScheme).hostname.toLowerCase();
    return (
      host === "linkedin.com" ||
      host === "www.linkedin.com" ||
      host === "lnkd.in" ||
      host.endsWith(".linkedin.com")
    );
  } catch {
    return false;
  }
}

export function postsStepCanSubmit(posts: PostEntry[]): boolean {
  const filled = posts.filter((p) => p.linkedinUrl.trim());
  return filled.length > 0 && filled.every((p) => p.fetchStatus === "success");
}

export function countSuccessfulPosts(posts: PostEntry[]): number {
  return posts.filter((p) => p.fetchStatus === "success").length;
}

interface PostsStepProps {
  posts: PostEntry[];
  loading: boolean;
  onPostsChange: (posts: PostEntry[]) => void;
  onFetchPost: (id: string, url: string) => Promise<void>;
}

function accuracyLabel(successCount: number): string {
  if (successCount >= OPTIMAL_POSTS) {
    return "Excellent — enough posts for a great reading of your content.";
  }
  if (successCount >= RECOMMENDED_POSTS) {
    return "Solid baseline — add more posts to sharpen your Garden and Report.";
  }
  if (successCount > 0) {
    return `Add ${RECOMMENDED_POSTS - successCount} more recommended post${RECOMMENDED_POSTS - successCount === 1 ? "" : "s"} for a meaningful baseline.`;
  }
  return "Paste your post URLs — accuracy improves as you add more.";
}

function PostAccuracyMeter({ successCount }: { successCount: number }) {
  const fillPercent = Math.min(100, (successCount / OPTIMAL_POSTS) * 100);
  const recommendedPercent = (RECOMMENDED_POSTS / OPTIMAL_POSTS) * 100;

  return (
    <div className="post-accuracy-meter">
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <span className="text-xs font-semibold text-garden-moss">Analysis accuracy</span>
        <span className="text-xs text-stone-500">
          {successCount} / {OPTIMAL_POSTS}+ posts
        </span>
      </div>

      <div className="post-accuracy-track" aria-hidden="true">
        <div className="post-accuracy-fill" style={{ width: `${fillPercent}%` }} />
        <div
          className="post-accuracy-marker post-accuracy-marker--recommended"
          style={{ left: `${recommendedPercent}%` }}
          title={`${RECOMMENDED_POSTS} posts recommended`}
        />
      </div>

      <div className="flex justify-between text-[10px] text-stone-400 mt-1">
        <span>0</span>
        <span>{RECOMMENDED_POSTS} recommended</span>
        <span>{OPTIMAL_POSTS}+ great reading</span>
      </div>

      <p className="text-xs text-stone-600 mt-2 leading-relaxed">{accuracyLabel(successCount)}</p>
      <p className="text-xs text-stone-500 mt-1 leading-relaxed">
        The more posts you add, the more accurate your Content Garden and Report will be.
      </p>
    </div>
  );
}

interface PostUrlFieldProps {
  post: PostEntry;
  index: number;
  loading: boolean;
  fetchingId: string | null;
  canRemove: boolean;
  onUpdate: (id: string, patch: Partial<PostEntry>) => void;
  onRemove: (id: string) => void;
  onQueueFetch: (post: PostEntry, url: string, immediate?: boolean) => void;
}

function PostUrlField({
  post,
  index,
  loading,
  fetchingId,
  canRemove,
  onUpdate,
  onRemove,
  onQueueFetch,
}: PostUrlFieldProps) {
  return (
    <div className="onboarding-post-card">
      <div className="flex justify-between items-center mb-2">
        <span className="text-xs font-medium text-stone-500">Post {index + 1}</span>
        {canRemove && (
          <button
            type="button"
            onClick={() => onRemove(post.id)}
            className="text-xs text-stone-400 hover:text-red-500"
          >
            Remove
          </button>
        )}
      </div>

      <input
        type="url"
        value={post.linkedinUrl}
        onChange={(e) => {
          const value = e.target.value;
          onUpdate(post.id, {
            linkedinUrl: value,
            fetchStatus: "idle",
            fetchError: null,
            text: "",
            previewUrl: null,
            tag: null,
            tagStatus: "idle",
          });
          onQueueFetch(post, value);
        }}
        onPaste={(e) => {
          const pasted = e.clipboardData.getData("text").trim();
          if (!isPostUrl(pasted)) return;
          e.preventDefault();
          onUpdate(post.id, {
            linkedinUrl: pasted,
            fetchStatus: "idle",
            fetchError: null,
            text: "",
            previewUrl: null,
            tag: null,
            tagStatus: "idle",
          });
          onQueueFetch({ ...post, linkedinUrl: pasted }, pasted, true);
        }}
        placeholder="https://www.linkedin.com/posts/..."
        className="onboarding-input w-full"
        disabled={loading}
      />

      {post.fetchStatus === "loading" || fetchingId === post.id ? (
        <p className="text-xs text-garden-moss mt-1">Fetching post...</p>
      ) : null}

      {post.fetchError && <p className="text-xs text-red-600 mt-1">{post.fetchError}</p>}

      {post.fetchStatus === "success" && (
        <div className="mt-2 rounded-lg bg-garden-sage/10 p-2 space-y-2">
          <div className="flex gap-2">
            {post.previewUrl && (
              <img
                src={post.previewUrl}
                alt={`Post ${index + 1} preview`}
                className="h-12 w-16 rounded object-cover border border-stone-200 shrink-0"
              />
            )}
            <p className="text-xs text-stone-700 leading-relaxed line-clamp-3">{post.text}</p>
          </div>

          {post.tagStatus === "loading" && (
            <p className="text-xs text-garden-moss">AI judging category...</p>
          )}

          {post.tag && post.tagStatus === "success" && (
            <p className="text-xs text-garden-moss font-medium">
              Planted in: {post.tag.category}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export default function PostsStep({
  posts,
  loading,
  onPostsChange,
  onFetchPost,
}: PostsStepProps) {
  const [fetchingId, setFetchingId] = useState<string | null>(null);
  const lastFetchedUrl = useRef<Record<string, string>>({});
  const fetchTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const recommendedPosts = posts.slice(0, RECOMMENDED_POSTS);
  const extraPosts = posts.slice(RECOMMENDED_POSTS);
  const successCount = countSuccessfulPosts(posts);

  const updatePost = (id: string, patch: Partial<PostEntry>) => {
    onPostsChange(posts.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  const addMorePost = () => onPostsChange([...posts, newPost()]);

  const removePost = (id: string) => {
    if (posts.length <= RECOMMENDED_POSTS) return;
    clearTimeout(fetchTimers.current[id]);
    delete fetchTimers.current[id];
    delete lastFetchedUrl.current[id];
    onPostsChange(posts.filter((p) => p.id !== id));
  };

  const handleFetch = async (post: PostEntry, url: string) => {
    const trimmed = url.trim();
    if (!isPostUrl(trimmed) || loading) return;
    if (lastFetchedUrl.current[post.id] === trimmed && post.fetchStatus === "success") return;

    setFetchingId(post.id);
    lastFetchedUrl.current[post.id] = trimmed;
    updatePost(post.id, {
      fetchStatus: "loading",
      fetchError: null,
      tag: null,
      tagStatus: "idle",
    });

    try {
      await onFetchPost(post.id, trimmed);
    } finally {
      setFetchingId((current) => (current === post.id ? null : current));
    }
  };

  const queueFetch = (post: PostEntry, url: string, immediate = false) => {
    clearTimeout(fetchTimers.current[post.id]);
    if (!isPostUrl(url) || loading) return;

    if (immediate) {
      void handleFetch(post, url);
      return;
    }

    fetchTimers.current[post.id] = setTimeout(() => {
      void handleFetch(post, url);
    }, 500);
  };

  useEffect(() => {
    return () => {
      Object.values(fetchTimers.current).forEach(clearTimeout);
    };
  }, []);

  return (
    <div className="space-y-4">
      <p className="text-sm text-stone-600">
        We recommend adding your <strong>last {RECOMMENDED_POSTS} posts</strong>. URLs fetch
        automatically — each classified post plants a flower in your garden.
      </p>

      <PostAccuracyMeter successCount={successCount} />

      <section className="space-y-2">
        <div>
          <h3 className="text-sm font-medium text-garden-moss">Your last {RECOMMENDED_POSTS} posts</h3>
          <p className="text-xs text-stone-500 mt-0.5">
            Start with your most recent posts for a solid content baseline.
          </p>
        </div>

        <div className="space-y-3 max-h-[32vh] overflow-y-auto pr-1">
          {recommendedPosts.map((post, i) => (
            <PostUrlField
              key={post.id}
              post={post}
              index={i}
              loading={loading}
              fetchingId={fetchingId}
              canRemove={false}
              onUpdate={updatePost}
              onRemove={removePost}
              onQueueFetch={queueFetch}
            />
          ))}
        </div>
      </section>

      <section className="space-y-2 pt-2 border-t border-stone-200/80">
        <div>
          <h3 className="text-sm font-medium text-garden-moss">Add more posts</h3>
          <p className="text-xs text-stone-500 mt-0.5">
            Optional — go beyond {RECOMMENDED_POSTS} to improve accuracy.{" "}
            <strong>{OPTIMAL_POSTS} posts or more</strong> fills the meter for a great reading.
          </p>
        </div>

        {extraPosts.length > 0 && (
          <div className="space-y-3 max-h-[24vh] overflow-y-auto pr-1">
            {extraPosts.map((post, i) => (
              <PostUrlField
                key={post.id}
                post={post}
                index={RECOMMENDED_POSTS + i}
                loading={loading}
                fetchingId={fetchingId}
                canRemove
                onUpdate={updatePost}
                onRemove={removePost}
                onQueueFetch={queueFetch}
              />
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={addMorePost}
          disabled={loading}
          className="text-sm text-garden-moss hover:underline disabled:opacity-50"
        >
          + Add another post
        </button>
      </section>
    </div>
  );
}

export { newPost, createRecommendedPosts, isPostUrl };
