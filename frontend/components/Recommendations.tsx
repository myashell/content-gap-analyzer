interface RecommendationsProps {
  recommendations: string[];
  compact?: boolean;
}

export default function Recommendations({ recommendations, compact }: RecommendationsProps) {
  if (!recommendations.length) return null;

  if (compact) {
    return (
      <div className="space-y-2 pt-2 border-t border-stone-200/80">
        <h3 className="text-xs font-semibold text-garden-moss">What to plant next</h3>
        <ol className="space-y-2">
          {recommendations.map((rec, i) => (
            <li key={i} className="flex gap-2 text-xs leading-relaxed">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-garden-moss text-white text-[10px] font-medium">
                {i + 1}
              </span>
              <span>{rec}</span>
            </li>
          ))}
        </ol>
      </div>
    );
  }

  return (
    <section className="garden-card p-6 space-y-4">
      <div>
        <h2 className="font-display text-2xl text-garden-moss">What to plant next</h2>
        <p className="text-sm text-stone-600 mt-1">
          Actionable ideas to close your content gaps and rebalance your garden.
        </p>
      </div>
      <ol className="space-y-3">
        {recommendations.map((rec, i) => (
          <li
            key={i}
            className="flex gap-3 rounded-lg border border-garden-sage/30 bg-white/60 p-4"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-garden-moss text-white text-sm font-medium">
              {i + 1}
            </span>
            <p className="text-sm leading-relaxed">{rec}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
