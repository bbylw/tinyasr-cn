type SectionHeadProps = {
  id?: string;
  index: string;
  latin: string;
  title: string;
  lead?: string;
  tone?: "ink" | "ivory";
  align?: "left" | "split";
};

export function SectionHead({
  id,
  index,
  latin,
  title,
  lead,
  tone = "ink",
  align = "split",
}: SectionHeadProps) {
  return (
    <header className={`section-head section-head--${tone} section-head--${align}`}>
      <div className="section-head__meta">
        <span className="section-head__index">{index}</span>
        <span className="section-head__rule" aria-hidden="true" />
        <span className="section-head__latin">{latin}</span>
      </div>
      <h2 id={id} className="section-head__title">
        {title}
      </h2>
      {lead ? <p className="section-head__lead">{lead}</p> : null}
    </header>
  );
}
