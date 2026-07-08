interface ThemesStepProps {
  intendedThemes: string[];
  onThemesChange: (themes: string[]) => void;
}

export default function ThemesStep({ intendedThemes, onThemesChange }: ThemesStepProps) {
  const updateTheme = (index: number, value: string) => {
    const next = [...intendedThemes];
    next[index] = value;
    onThemesChange(next);
  };

  const addTheme = () => {
    if (intendedThemes.length < 5) onThemesChange([...intendedThemes, ""]);
  };

  const removeTheme = (index: number) => {
    if (intendedThemes.length > 1) {
      onThemesChange(intendedThemes.filter((_, i) => i !== index));
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-stone-600">
        Define the themes you want to be known for. Each theme becomes a flower bed in your
        garden — visible immediately as you type.
      </p>

      <div>
        <label className="block text-sm font-medium mb-2">What do you want to be known for?</label>
        <div className="space-y-2">
          {intendedThemes.map((theme, i) => (
            <div key={i} className="flex gap-2">
              <input
                type="text"
                value={theme}
                onChange={(e) => updateTheme(i, e.target.value)}
                placeholder={`Theme ${i + 1}`}
                className="onboarding-input flex-1"
              />
              {intendedThemes.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeTheme(i)}
                  className="text-stone-400 hover:text-red-500 px-2"
                  aria-label={`Remove theme ${i + 1}`}
                >
                  ×
                </button>
              )}
            </div>
          ))}
        </div>
        {intendedThemes.length < 5 && (
          <button type="button" onClick={addTheme} className="mt-2 text-sm text-garden-moss hover:underline">
            + Add theme
          </button>
        )}
      </div>
    </div>
  );
}
