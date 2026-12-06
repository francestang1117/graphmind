import { ArrowUpRight } from "lucide-react";
import type { DiseaseGuidePoint } from "../../services/api";

interface GuideNextQuestionsProps {
  questions: DiseaseGuidePoint[];
  onSelect: (pointId: string) => void;
}

export default function GuideNextQuestions({ questions, onSelect }: GuideNextQuestionsProps) {
  if (questions.length === 0) return null;

  return (
    <div className="disease-guide-next-questions" aria-label="接下来你可能想知道">
      <span className="disease-guide-next-questions-label">接下来你可能想知道</span>
      <div className="disease-guide-next-question-list">
        {questions.map((point) => (
          <button
            type="button"
            key={point.id}
            onClick={() => onSelect(point.id)}
          >
            {point.question || point.text}
            <ArrowUpRight size={16} strokeWidth={1.8} aria-hidden="true" />
          </button>
        ))}
      </div>
    </div>
  );
}
