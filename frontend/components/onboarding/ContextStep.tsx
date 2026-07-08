interface ContextStepProps {
  currentTopics: string;
  naturalTendencies: string;
  onCurrentTopicsChange: (value: string) => void;
  onNaturalTendenciesChange: (value: string) => void;
}

export default function ContextStep({
  currentTopics,
  naturalTendencies,
  onCurrentTopicsChange,
  onNaturalTendenciesChange,
}: ContextStepProps) {
  return (
    <div className="space-y-4">
      <p className="text-sm text-stone-600">
        Help the analyzer understand your current content mix and what you most enjoy posting about.
      </p>

      <div>
        <label className="block text-sm font-medium mb-2">What do you currently post about?</label>
        <textarea
          value={currentTopics}
          onChange={(e) => onCurrentTopicsChange(e.target.value)}
          rows={4}
          className="onboarding-input w-full resize-none"
          placeholder="Describe your current content mix..."
        />
      </div>

      <div>
        <label className="block text-sm font-medium mb-2">What are your favorite things to post about?</label>
        <textarea
          value={naturalTendencies}
          onChange={(e) => onNaturalTendenciesChange(e.target.value)}
          rows={3}
          className="onboarding-input w-full resize-none"
          placeholder="Topics you love sharing, even if you don't post about them as much..."
        />
      </div>
    </div>
  );
}
