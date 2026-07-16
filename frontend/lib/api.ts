import type { AnalysisResult, LinkedInExtractResult, PostTagResult, SampleData } from "./types";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export async function fetchSample(): Promise<SampleData> {
  const res = await fetch(`${API_URL}/api/sample`);
  if (!res.ok) throw new Error("Failed to load sample data");
  return res.json();
}

export async function fetchSampleImage(filename: string): Promise<Blob> {
  const res = await fetch(`${API_URL}/api/sample/images/${filename}`);
  if (!res.ok) throw new Error(`Failed to load sample image: ${filename}`);
  return res.blob();
}

export async function extractLinkedInPost(url: string): Promise<LinkedInExtractResult> {
  const res = await fetch(`${API_URL}/api/linkedin/extract`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    const detail = err.detail;
    throw new Error(
      typeof detail === "string" ? detail : "Failed to extract post"
    );
  }

  return res.json();
}

export async function classifyPost(
  text: string,
  intendedThemes: string[]
): Promise<PostTagResult> {
  const res = await fetch(`${API_URL}/api/posts/classify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, intended_themes: intendedThemes }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    const detail = err.detail;
    throw new Error(
      typeof detail === "string" ? detail : "Failed to classify post"
    );
  }

  return res.json();
}

export async function analyzeContent(formData: FormData): Promise<AnalysisResult> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api/analyze`, {
      method: "POST",
      body: formData,
    });
  } catch {
    throw new Error(
      `Could not reach the analysis server at ${API_URL}. Make sure the backend is running.`
    );
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    const detail = err.detail;
    throw new Error(
      typeof detail === "string" ? detail : "Analysis failed"
    );
  }

  return res.json();
}
