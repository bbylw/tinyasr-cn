import { useRef, type KeyboardEvent } from "react";

export type TabItem = { id: string; label: string; meta?: string };

type TabListProps = {
  tabs: TabItem[];
  active: string;
  onChange: (id: string) => void;
  label: string;
  idPrefix: string;
  panelId?: string;
  tone?: "ink" | "ivory";
  className?: string;
};

export function TabList({
  tabs,
  active,
  onChange,
  label,
  idPrefix,
  panelId,
  tone = "ink",
  className,
}: TabListProps) {
  const controls = panelId ?? `${idPrefix}-panel`;
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let next = index;
    if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
    else if (event.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = tabs.length - 1;
    else return;
    event.preventDefault();
    const item = tabs[next];
    onChange(item.id);
    refs.current[next]?.focus();
  };

  return (
    <div
      className={["tab-list", `tab-list--${tone}`, className].filter(Boolean).join(" ")}
      role="tablist"
      aria-label={label}
    >
      {tabs.map((tab, index) => {
        const selected = tab.id === active;
        return (
          <button
            key={tab.id}
            ref={(node) => {
              refs.current[index] = node;
            }}
            id={`${idPrefix}-tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={controls}
            tabIndex={selected ? 0 : -1}
            className={`tab-list__tab${selected ? " is-active" : ""}`}
            onClick={() => onChange(tab.id)}
            onKeyDown={(event) => onKeyDown(event, index)}
          >
            <span className="tab-list__label">{tab.label}</span>
            {tab.meta ? <span className="tab-list__meta">{tab.meta}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
