import { LANDING_SECTIONS } from "../data/site";
import { useActiveSection } from "../lib/hooks";

const IDS = LANDING_SECTIONS.map((s) => s.id);

export function ChapterRail() {
  const active = useActiveSection(IDS);
  return (
    <aside className="chapter-rail" aria-label="章节索引">
      <span className="chapter-rail__line" aria-hidden="true" />
      <ol className="chapter-rail__list">
        {LANDING_SECTIONS.map((section) => {
          const isActive = active === section.id;
          return (
            <li key={section.id}>
              <a
                href={`#${section.id}`}
                className={`chapter-rail__item${isActive ? " is-active" : ""}`}
                aria-current={isActive ? "true" : undefined}
              >
                <span className="chapter-rail__num">{section.index}</span>
                <span className="chapter-rail__dot" aria-hidden="true" />
                <span className="chapter-rail__label">{section.label}</span>
              </a>
            </li>
          );
        })}
      </ol>
    </aside>
  );
}
