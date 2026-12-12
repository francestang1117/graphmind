import type {
  DiseaseGuideReadingIntent,
  DiseaseGuideReadingPath,
} from "../../services/api";

interface GuideIntentPickerProps {
  paths: DiseaseGuideReadingPath[];
  activeIntent: DiseaseGuideReadingIntent;
  onSelect: (intent: DiseaseGuideReadingIntent) => void;
}

export default function GuideIntentPicker({
  paths,
  activeIntent,
  onSelect,
}: GuideIntentPickerProps) {
  if (paths.length === 0) return null;

  return (
    <section
      id="disease-guide-intent-picker"
      className="disease-guide-intent-picker"
      aria-labelledby="disease-guide-intent-title"
    >
      <div className="disease-guide-intent-heading">
        <span className="disease-guide-section-kicker">从你的问题开始</span>
        <h3 id="disease-guide-intent-title" tabIndex={-1}>你想先了解哪一部分？</h3>
      </div>
      <div className="disease-guide-intent-options">
        {paths.map((path) => {
          const isActive = path.id === activeIntent;
          return (
            <button
              type="button"
              key={path.id}
              className={`disease-guide-intent-option${isActive ? " active" : ""}`}
              aria-pressed={isActive}
              onClick={() => onSelect(path.id)}
            >
              <strong>{path.label}</strong>
              <span>{path.intro}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
