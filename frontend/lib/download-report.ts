import type { AnalysisResult, GapSectionItem, PostEntry } from "./types";

export interface ReportDownloadInput {
  result: AnalysisResult;
  intendedThemes: string[];
  currentTopics: string;
  naturalTendencies: string;
  posts: PostEntry[];
}

function gapLabel(gapScore: number): string {
  if (gapScore >= 0.7) return "Large gap from your themes";
  if (gapScore >= 0.5) return "Notable gap from your themes";
  if (gapScore >= 0.25) return "Some gap from your themes";
  return "Minimal gap — you're on track";
}

function formatSection(title: string, items: GapSectionItem[]): string {
  if (!items.length) return "";
  const lines = items.map(
    (item) => `### ${item.theme}\n${item.explanation}`
  );
  return `## ${title}\n\n${lines.join("\n\n")}\n\n`;
}

function formatGarden(result: AnalysisResult): string {
  if (!result.garden.length) return "";
  const beds = result.garden.map((bed) => {
    const alignment =
      bed.alignment_score != null
        ? ` — alignment ${Math.round(bed.alignment_score * 100)}%`
        : "";
    return `- **${bed.name}** (${bed.state}, ${bed.post_count} post${
      bed.post_count === 1 ? "" : "s"
    }${alignment}): ${bed.explanation}`;
  });
  return `## Content garden\n\n${beds.join("\n")}\n\n`;
}

function formatPosts(posts: PostEntry[]): string {
  const analyzed = posts.filter((post) => post.fetchStatus === "success" && post.text.trim());
  if (!analyzed.length) return "";

  const lines = analyzed.map((post, index) => {
    const preview = post.text.trim().replace(/\s+/g, " ").slice(0, 180);
    const category = post.tag?.category ?? "Unclassified";
    const confidence =
      post.tag?.confidence != null ? ` (${Math.round(post.tag.confidence * 100)}% confidence)` : "";
    return `${index + 1}. **${category}**${confidence}\n   ${preview}${post.text.length > 180 ? "…" : ""}`;
  });

  return `## Posts analyzed\n\n${lines.join("\n\n")}\n\n`;
}

export function buildReportMarkdown({
  result,
  intendedThemes,
  currentTopics,
  naturalTendencies,
  posts,
}: ReportDownloadInput): string {
  const themes = intendedThemes.map((theme) => theme.trim()).filter(Boolean);
  const gapScore = 1 - result.alignment_score;
  const gapPercent = Math.round(gapScore * 100);
  const generatedAt = new Date().toLocaleString();

  let report = `# Content Gap Report\n\n`;
  report += `Generated: ${generatedAt}\n\n`;

  if (themes.length) {
    report += `## Intended themes\n\n${themes.map((theme) => `- ${theme}`).join("\n")}\n\n`;
  }

  if (currentTopics.trim() || naturalTendencies.trim()) {
    report += `## Your content mix\n\n`;
    if (currentTopics.trim()) {
      report += `**Current topics**\n${currentTopics.trim()}\n\n`;
    }
    if (naturalTendencies.trim()) {
      report += `**Natural tendencies**\n${naturalTendencies.trim()}\n\n`;
    }
  }

  report += `## Summary\n\n${result.summary}\n\n`;
  report += `## Alignment\n\n`;
  report += `- Gap score: **${gapPercent}%**\n`;
  report += `- Assessment: ${gapLabel(gapScore)}\n`;
  report += `- Alignment label: ${result.alignment_label}\n\n`;

  report += formatSection("Aligned areas", result.aligned_areas);
  report += formatSection("Content gaps", result.content_gaps);
  report += formatSection("Overgrown themes", result.overgrown_themes);
  report += formatSection("Underdeveloped themes", result.underdeveloped_themes);

  if (result.repositioning.triggered) {
    report += `## Repositioning alert\n\n`;
    if (result.repositioning.message) {
      report += `${result.repositioning.message}\n\n`;
    }
    if (result.repositioning.alternatives.length) {
      report += `Suggested directions:\n`;
      report += result.repositioning.alternatives.map((alt) => `- ${alt}`).join("\n");
      report += `\n\n`;
    }
  }

  if (result.recommendations.length) {
    report += `## What to plant next\n\n`;
    report += result.recommendations.map((rec, i) => `${i + 1}. ${rec}`).join("\n");
    report += `\n\n`;
  }

  report += formatGarden(result);
  report += formatPosts(posts);

  return report.trimEnd() + "\n";
}

export function downloadReport(input: ReportDownloadInput): void {
  const markdown = buildReportMarkdown(input);
  const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const date = new Date().toISOString().slice(0, 10);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `content-gap-report-${date}.md`;
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
