import type { GardenBedLayout, GardenFlower, PostEntry } from "@/lib/types";
import { flowerColorsForBed } from "@/components/garden/garden-utils";

/** Map a fetched post to the garden bed (theme) it belongs in. */
export function resolvePostCategory(post: PostEntry, themes: string[]): string | null {
  if (post.tag?.category) return post.tag.category;
  if (post.fetchStatus !== "success" || !post.text.trim()) return null;

  const text = post.text.toLowerCase();
  for (const theme of themes) {
    const tokens = theme
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((token) => token.length > 3);
    if (tokens.length === 0) continue;
    const hits = tokens.filter((token) => text.includes(token)).length;
    if (hits >= Math.max(1, Math.ceil(tokens.length * 0.35))) return theme;
  }

  return null;
}

function postToFlower(post: PostEntry, category: string): GardenFlower {
  return {
    id: post.id,
    text_preview: post.text.slice(0, 100).replace(/\n/g, " "),
    category,
  };
}

/** Live garden state before full analysis — themes become beds, classified posts become flowers. */
export function buildPreviewGarden(
  intendedThemes: string[],
  posts: PostEntry[]
): GardenBedLayout[] {
  const themes = intendedThemes.map((t) => t.trim()).filter(Boolean);
  const postsByCategory = new Map<string, PostEntry[]>();

  for (const post of posts) {
    const category = resolvePostCategory(post, themes);
    if (!category) continue;
    const list = postsByCategory.get(category) ?? [];
    list.push(post);
    postsByCategory.set(category, list);
  }

  const discovered = Array.from(postsByCategory.keys()).filter((name) => !themes.includes(name));
  const bedNames = [...themes, ...discovered];

  if (bedNames.length === 0) return [];

  return bedNames.map((name, index) => {
    const colors = flowerColorsForBed(index);
    const categoryPosts = postsByCategory.get(name) ?? [];
    const isIntended = themes.includes(name);

    return {
      name,
      state: categoryPosts.length > 0 ? "seedling" : "empty",
      source: isIntended ? "intended" : "discovered",
      post_count: categoryPosts.length,
      alignment_score: null,
      explanation: categoryPosts.length
        ? `${categoryPosts.length} post(s) in this theme`
        : "Waiting for posts in this theme",
      color_petal: colors.petal,
      color_center: colors.center,
      color_leaf: colors.leaf,
      flowers: categoryPosts.map((post) => postToFlower(post, name)),
    };
  });
}
