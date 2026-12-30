import { useRef, useState, type ButtonHTMLAttributes } from "react";
import { writeClipboard } from "../lib/clipboard";

type CopyButtonProps = {
  value: string;
  label?: string;
  copiedLabel?: string;
  className?: string;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onClick" | "value">;

export function CopyButton({
  value,
  label = "复制",
  copiedLabel = "已复制",
  className,
  ...rest
}: CopyButtonProps) {
  const [state, setState] = useState<"idle" | "done" | "error">("idle");
  const timer = useRef<number>(0);

  const handleClick = async () => {
    window.clearTimeout(timer.current);
    try {
      await writeClipboard(value);
      setState("done");
    } catch {
      setState("error");
    }
    timer.current = window.setTimeout(() => setState("idle"), 1800);
  };

  return (
    <button
      type="button"
      className={["copy-button", className].filter(Boolean).join(" ")}
      onClick={handleClick}
      data-state={state}
      {...rest}
    >
      {state === "done" ? copiedLabel : state === "error" ? "复制失败" : label}
    </button>
  );
}
