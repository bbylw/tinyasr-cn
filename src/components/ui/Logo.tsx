import type { AnchorHTMLAttributes } from "react";
import { withBase, Link } from "../../lib/router";

type LogoProps = {
  tone?: "ink" | "ivory";
  compact?: boolean;
};

export function Logo({ tone = "ink", compact = false }: LogoProps) {
  return (
    <Link to="/" className={`logo logo--${tone}`} aria-label="tinyasr 首页">
      <span className="logo__mark" aria-hidden="true">
        <i style={{ height: "10px" }} />
        <i style={{ height: "20px" }} />
        <i style={{ height: "30px" }} className="logo__mark-peak" />
        <i style={{ height: "16px" }} />
        <i style={{ height: "24px" }} />
        <i style={{ height: "9px" }} />
      </span>
      {!compact && <span className="logo__word">tinyasr</span>}
    </Link>
  );
}

export function DemoAnchor({
  className,
  children,
  ...rest
}: AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <a href={withBase("/demo/")} className={className} {...rest}>
      {children}
    </a>
  );
}
