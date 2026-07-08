import type { AnalysisResult, GapSectionItem } from "@/lib/types";
import Recommendations from "../Recommendations";

interface ResultsStepProps {
  result: AnalysisResult;
}

function gapLabel(gapScore: number): string {
  if (gapScore >= 0.7) return "Large gap from your themes";
  if (gapScore >= 0.5) return "Notable gap from your themes";
  if (gapScore >= 0.25) return "Some gap from your themes";
  return "Minimal gap — you're on track";
}

function Section({
  title,
  emoji,
  items,
  accent,
}: {
  title: string;
  emoji: string;
  items: GapSectionItem[];
  accent: string;
}) {
  if (!items.length) return null;
  return (
    <div>
      <h3 className={`text-xs font-semibold ${accent} mb-1.5`}>
        {emoji} {title}
      </h3>
      <ul className="space-y-2">
        {items.map((item) => (
          <li key={item.theme} className="rounded-lg bg-white/70 p-2.5 border border-stone-100">
            <p className="font-medium text-xs">{item.theme}</p>
            <p className="text-xs text-stone-600 mt-0.5 leading-relaxed">{item.explanation}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function ResultsStep({ result }: ResultsStepProps) {
  const gapScore = 1 - result.alignment_score;
  const gapPercent = Math.round(gapScore * 100);
  const label = gapLabel(gapScore);
  const isHighGap = gapScore >= 0.5;

  return (
    <div className="space-y-4">
      <p className="text-sm text-stone-600 leading-relaxed">{result.summary}</p>

      <div
        className={`flex items-center gap-3 rounded-xl p-3 ${
          isHighGap ? "bg-amber-50 border border-amber-200/80" : "bg-garden-moss/10"
        }`}
      >
        <div
          className={`text-2xl font-display ${isHighGap ? "text-amber-800" : "text-garden-moss"}`}
        >
          {gapPercent}%
        </div>
        <div>
          <p
            className={`font-medium text-sm ${isHighGap ? "text-amber-900" : "text-garden-moss"}`}
          >
            {label}
          </p>
          <p className="text-xs text-stone-600">
            How far your recent posts drift from your main themes
          </p>
        </div>
      </div>

      <div className="space-y-4 max-h-[38vh] overflow-y-auto pr-1">
        <Section title="Aligned" emoji="✅" items={result.aligned_areas} accent="text-garden-moss" />
        <Section title="Gaps" emoji="⚠️" items={result.content_gaps} accent="text-amber-700" />
        <Section
          title="Overgrown"
          emoji="🌾"
          items={result.overgrown_themes}
          accent="text-garden-weed"
        />
        <Section
          title="Underdeveloped"
          emoji="🌱"
          items={result.underdeveloped_themes}
          accent="text-garden-leaf"
        />

        {result.repositioning.triggered && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 space-y-1">
            <p className="font-medium text-sm text-amber-900">Repositioning alert</p>
            {result.repositioning.message && (
              <p className="text-xs text-amber-800">{result.repositioning.message}</p>
            )}
          </div>
        )}
      </div>

      <Recommendations recommendations={result.recommendations} compact />
    </div>
  );
}
