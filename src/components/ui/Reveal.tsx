import type { CSSProperties, ElementType, ReactNode } from "react";
import { useInView } from "../../lib/hooks";

type RevealProps = {
  children: ReactNode;
  as?: ElementType;
  className?: string;
  delay?: number;
  style?: CSSProperties;
  id?: string;
  threshold?: number;
};

export function Reveal({
  children,
  as: Tag = "div",
  className,
  delay = 0,
  style,
  id,
  threshold = 0.12,
}: RevealProps) {
  const [ref, inView] = useInView<HTMLDivElement>({ threshold, once: true });
  return (
    <Tag
      ref={ref}
      id={id}
      data-reveal=""
      data-in-view={inView ? "true" : "false"}
      className={[className, inView ? "is-visible" : ""].filter(Boolean).join(" ")}
      style={{ ...style, "--reveal-delay": `${delay}ms` } as CSSProperties}
    >
      {children}
    </Tag>
  );
}
