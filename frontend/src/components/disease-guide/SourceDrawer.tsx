import { ExternalLink, X } from "lucide-react";
import type { DiseaseGuideSource } from "../../services/api";
import { sourceLanguageLabels } from "./sourceLabels";
import { useEffect, useRef } from "react";

interface SourceDrawerProps {
  source: DiseaseGuideSource;
  onClose: () => void;
}

export default function SourceDrawer({ source, onClose }: SourceDrawerProps) {
  const drawerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const drawer = drawerRef.current;
    if (!drawer) return;

    drawer.focus();

    const focusableSelector = "button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex=\"-1\"])";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;

      const focusable = Array.from(drawer.querySelectorAll<HTMLElement>(focusableSelector));
      if (focusable.length === 0) {
        event.preventDefault();
        drawer.focus();
        return;
      }

      // Keep Tab navigation inside the drawer when focus reaches either end.
      const currentIndex = focusable.indexOf(document.activeElement as HTMLElement);
      if (event.shiftKey && (currentIndex <= 0 || currentIndex === -1)) {
        event.preventDefault();
        focusable[focusable.length - 1].focus();
      } else if (!event.shiftKey && (currentIndex === focusable.length - 1 || currentIndex === -1)) {
        event.preventDefault();
        focusable[0].focus();
      }
    };

    const keepFocusInside = (event: FocusEvent) => {
      if (!drawer.contains(event.target as Node)) drawer.focus();
    }

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("focusin", keepFocusInside);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("focusin", keepFocusInside);
    };

  }, [source, onClose]);

  return (
    <div className="disease-guide-source-backdrop" role="presentation" onClick={onClose}>
      <aside
        className="disease-guide-source-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="disease-guide-source-title"
        ref={drawerRef}
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="disease-guide-source-heading">
          <div>
            <span className="disease-guide-section-kicker">来源</span>
            <h3 id="disease-guide-source-title">{source.title}</h3>
          </div>
          <button type="button" className="disease-guide-icon-button" aria-label="关闭来源" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <p className="disease-guide-source-organization">{source.organization}</p>
        {source.language && (
          <p className="disease-guide-source-checked">
            资料语言：{sourceLanguageLabels[source.language] ?? source.language}
          </p>
        )}
        <p className="disease-guide-source-checked">核查日期：{source.checked_at}</p>
        {source.usage_note && (
          <p className="disease-guide-source-usage">本指南使用它来：{source.usage_note}</p>
        )}
        <a className="disease-guide-source-link" href={source.url} target="_blank" rel="noreferrer">
          打开原始来源 <ExternalLink size={14} />
        </a>
      </aside>
    </div>
  );
}
