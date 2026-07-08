export type GardenState = "thriving" | "seedling" | "empty" | "weed";

export interface ThemeBed {
  name: string;
  state: GardenState;
  explanation: string;
  post_count: number;
  alignment_score?: number | null;
  source: "intended" | "discovered";
}

export interface GardenFlower {
  id: string;
  text_preview: string;
  category: string;
}

export interface GardenBedLayout {
  name: string;
  state: GardenState;
  source: "intended" | "discovered";
  post_count: number;
  alignment_score?: number | null;
  explanation: string;
  color_petal: string;
  color_center: string;
  color_leaf: string;
  flowers: GardenFlower[];
}

export interface ClusterInfo {
  id: number;
  label: string;
  post_count: number;
  matched_intended_theme?: string | null;
  similarity?: number | null;
}

export interface GapSectionItem {
  theme: string;
  explanation: string;
}

export interface RepositioningAlert {
  triggered: boolean;
  message?: string | null;
  alternatives: string[];
}

export interface AnalysisResult {
  alignment_score: number;
  alignment_label: string;
  themes: ThemeBed[];
  garden: GardenBedLayout[];
  clusters: ClusterInfo[];
  aligned_areas: GapSectionItem[];
  content_gaps: GapSectionItem[];
  overgrown_themes: GapSectionItem[];
  underdeveloped_themes: GapSectionItem[];
  recommendations: string[];
  repositioning: RepositioningAlert;
  summary: string;
}

export type PostFetchStatus = "idle" | "loading" | "success" | "error";
export type PostTagSource = "intended" | "other";

export interface PostTag {
  category: string;
  source: PostTagSource;
  confidence: number;
  reasoning: string;
}

export interface PostEntry {
  id: string;
  linkedinUrl: string;
  text: string;
  previewUrl: string | null;
  fetchStatus: PostFetchStatus;
  fetchError: string | null;
  tag: PostTag | null;
  tagStatus: "idle" | "loading" | "success" | "error";
}

export interface PostTagResult {
  category: string;
  source: PostTagSource;
  confidence: number;
  reasoning: string;
}

export interface LinkedInExtractResult {
  text: string;
  image_data_url: string;
  image_url: string;
  source_url: string;
}

export interface SampleData {
  intendedThemes: string[];
  currentTopics: string;
  naturalTendencies: string;
  posts: { text: string; image: string; category?: string; source?: PostTagSource }[];
}
