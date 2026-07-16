"use client";

import type { AnalysisResult, GardenBedLayout, PostEntry } from "@/lib/types";
import { downloadReport } from "@/lib/download-report";
import ContextStep from "./ContextStep";
import PostsStep, { postsStepCanSubmit } from "./PostsStep";
import ResultsStep from "./ResultsStep";
import ThemesStep from "./ThemesStep";

export const ONBOARDING_STEPS = [
  { id: 1, label: "Themes", title: "Plant your intentions" },
  { id: 2, label: "Context", title: "Your content mix" },
  { id: 3, label: "Posts", title: "Recent posts" },
  { id: 4, label: "Report", title: "Content gap report" },
] as const;

export type OnboardingStepId = (typeof ONBOARDING_STEPS)[number]["id"];

interface OnboardingPanelProps {
  step: OnboardingStepId;
  onStepChange: (step: OnboardingStepId) => void;
  intendedThemes: string[];
  currentTopics: string;
  naturalTendencies: string;
  posts: PostEntry[];
  loading: boolean;
  error: string | null;
  result: AnalysisResult | null;
  garden: GardenBedLayout[];
  onThemesChange: (themes: string[]) => void;
  onCurrentTopicsChange: (value: string) => void;
  onNaturalTendenciesChange: (value: string) => void;
  onPostsChange: (posts: PostEntry[]) => void;
  onSubmit: () => void;
  onTrySample: () => void;
  onFetchPost: (id: string, url: string) => Promise<void>;
  onPanToBed: (index: number) => void;
  onPanToCenter: () => void;
}

export default function OnboardingPanel({
  step,
  onStepChange,
  intendedThemes,
  currentTopics,
  naturalTendencies,
  posts,
  loading,
  error,
  result,
  garden,
  onThemesChange,
  onCurrentTopicsChange,
  onNaturalTendenciesChange,
  onPostsChange,
  onSubmit,
  onTrySample,
  onFetchPost,
  onPanToBed,
  onPanToCenter,
}: OnboardingPanelProps) {
  const current = ONBOARDING_STEPS.find((s) => s.id === step)!;
  const themes = intendedThemes.map((t) => t.trim()).filter(Boolean);

  const canGoNext =
    step === 1
      ? themes.length > 0
      : step === 2
        ? Boolean(currentTopics.trim() && naturalTendencies.trim())
        : step === 3
          ? postsStepCanSubmit(posts)
          : false;

  const goNext = () => {
    if (step < 3 && canGoNext) onStepChange((step + 1) as OnboardingStepId);
    if (step === 3 && canGoNext && !loading) onSubmit();
  };

  const goBack = () => {
    if (step > 1) onStepChange((step - 1) as OnboardingStepId);
  };

  const handleDownloadReport = () => {
    if (!result) return;
    downloadReport({
      result,
      intendedThemes,
      currentTopics,
      naturalTendencies,
      posts,
    });
  };

  return (
    <aside className="onboarding-panel">
      <div className="onboarding-card">
        <header className="onboarding-header">
          <div>
            <p className="onboarding-eyebrow">Content Gap Analyzer</p>
            <h1 className="onboarding-title">{current.title}</h1>
          </div>
          <button
            type="button"
            onClick={onTrySample}
            disabled={loading}
            className="onboarding-sample-btn"
          >
            Try sample
          </button>
        </header>

        <nav className="onboarding-steps" aria-label="Onboarding progress">
          {ONBOARDING_STEPS.map((s) => {
            const isActive = s.id === step;
            const isDone = s.id < step || (s.id === 4 && Boolean(result));
            const isDisabled = s.id === 4 && !result;
            return (
              <button
                key={s.id}
                type="button"
                disabled={isDisabled || loading}
                onClick={() => !isDisabled && onStepChange(s.id)}
                className={`onboarding-step-pill${isActive ? " is-active" : ""}${isDone ? " is-done" : ""}`}
              >
                <span className="onboarding-step-num">{s.id}</span>
                <span>{s.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="onboarding-body">
          {step === 1 && (
            <ThemesStep intendedThemes={intendedThemes} onThemesChange={onThemesChange} />
          )}
          {step === 2 && (
            <ContextStep
              currentTopics={currentTopics}
              naturalTendencies={naturalTendencies}
              onCurrentTopicsChange={onCurrentTopicsChange}
              onNaturalTendenciesChange={onNaturalTendenciesChange}
            />
          )}
          {step === 3 && (
            <PostsStep
              posts={posts}
              loading={loading}
              onPostsChange={onPostsChange}
              onFetchPost={onFetchPost}
            />
          )}
          {step === 4 && result && <ResultsStep result={result} />}

          {error && (
            <div className="onboarding-error">{error}</div>
          )}

          {loading && (
            <div className="onboarding-loading">
              <p className="font-display text-garden-moss">Tending your garden...</p>
              <p className="text-xs text-stone-500 mt-1">
                Judging categories, embedding content, and generating insights
              </p>
            </div>
          )}
        </div>

        {step < 4 && (
          <footer className="onboarding-footer">
            <button
              type="button"
              onClick={goBack}
              disabled={step === 1 || loading}
              className="onboarding-nav-btn onboarding-nav-back"
            >
              Back
            </button>
            <button
              type="button"
              onClick={goNext}
              disabled={!canGoNext || loading}
              className="onboarding-nav-btn onboarding-nav-next"
            >
              {step === 3
                ? loading
                  ? "Analyzing..."
                  : "Analyze garden"
                : "Continue"}
            </button>
          </footer>
        )}

        {step === 4 && result && (
          <footer className="onboarding-footer">
            <button
              type="button"
              onClick={goBack}
              disabled={loading}
              className="onboarding-nav-btn onboarding-nav-back"
            >
              Back
            </button>
            <button
              type="button"
              onClick={handleDownloadReport}
              disabled={loading}
              className="onboarding-nav-btn onboarding-nav-next onboarding-download-btn"
            >
              Download report
            </button>
          </footer>
        )}
      </div>

      <div className="onboarding-legend">
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-xs font-medium text-stone-600">Garden beds</span>
          <button type="button" onClick={onPanToCenter} className="text-xs text-garden-moss hover:underline">
            Center
          </button>
        </div>
        {garden.length === 0 ? (
          <p className="text-xs text-stone-500">
            Add themes in step 1 — beds will appear in the garden.
          </p>
        ) : (
          <ul className="onboarding-legend-list">
            {garden.map((bed, i) => (
              <li key={`${bed.name}-${i}`}>
                <button
                  type="button"
                  onClick={() => onPanToBed(i)}
                  className="onboarding-legend-item"
                >
                  <span
                    className="onboarding-legend-swatch"
                    style={{ backgroundColor: bed.color_petal }}
                  />
                  <span className="truncate">{bed.name}</span>
                  <span className="text-stone-400 shrink-0">({bed.post_count})</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
