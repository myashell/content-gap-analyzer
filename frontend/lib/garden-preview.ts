import type { GardenBedLayout, PostEntry } from "@/lib/types";

const FLOWER_PALETTE = [
  { petal: "#e85d9b", center: "#ffd95a", leaf: "#3d9a5c" },
  { petal: "#f4a24c", center: "#ffe566", leaf: "#3d9a5c" },
  { petal: "#e76f51", center: "#ffd95a", leaf: "#2d6a4f" },
  { petal: "#6b9df6", center: "#ffe566", leaf: "#3d9a5c" },
  { petal: "#c77dff", center: "#ffd95a", leaf: "#3d9a5c" },
  { petal: "#f8f9fa", center: "#ffd95a", leaf: "#2d6a4f" },
  { petal: "#ff6b9d", center: "#fff3b0", leaf: "#40916c" },
  { petal: "#52b788", center: "#ffd95a", leaf: "#1b4332" },
];

function colorForCategory(category: string, colorIndex: Record<string, number>) {
  if (!(category in colorIndex)) colorIndex[category] = Object.keys(colorIndex).length;
  return FLOWER_PALETTE[colorIndex[category] % FLOWER_PALETTE.length];
}

/** Live garden state before full analysis — themes become beds, classified posts become flowers. */
export function buildPreviewGarden(
  intendedThemes: string[],
  posts: PostEntry[]
): GardenBedLayout[] {
  const themes = intendedThemes.map((t) => t.trim()).filter(Boolean);
  const colorIndex: Record<string, number> = {};
  const postsByCategory = new Map<string, PostEntry[]>();

  for (const post of posts) {
    if (!post.tag) continue;
    const list = postsByCategory.get(post.tag.category) ?? [];
    list.push(post);
    postsByCategory.set(post.tag.category, list);
  }

  const bedNames = new Set(themes);
  for (const category of postsByCategory.keys()) bedNames.add(category);

  if (bedNames.size === 0) return [];

  return Array.from(bedNames).map((name) => {
    const colors = colorForCategory(name, colorIndex);
    const categoryPosts = postsByCategory.get(name) ?? [];
    const isIntended = themes.includes(name);

    return {
      name,
      state: categoryPosts.length > 0 ? "seedling" : "empty",
      source: isIntended ? "intended" : "discovered",
      post_count: categoryPosts.length,
      alignment_score: null,
      explanation: categoryPosts.length
        ? `${categoryPosts.length} post(s) classified here`
        : "Waiting for posts in this category",
      color_petal: colors.petal,
      color_center: colors.center,
      color_leaf: colors.leaf,
      flowers: categoryPosts.map((post) => ({
        id: post.id,
        text_preview: post.text.slice(0, 100).replace(/\n/g, " "),
        category: post.tag!.category,
      })),
    };
  });
}
