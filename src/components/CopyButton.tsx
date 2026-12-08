import { useEffect, useState } from "react";

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Clipboard API needs a secure context; fall back for local/file pages.
    try {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand("copy");
      textarea.remove();
      return copied;
    } catch {
      return false;
    }
  }
}

interface CopyButtonProps {
  readonly text: string;
  readonly label?: string;
  readonly className?: string;
  readonly title?: string;
}

export function CopyButton({
  text,
  label = "複製指令",
  className = "text-button",
  title,
}: CopyButtonProps) {
  const [state, setState] = useState<"idle" | "copied" | "error">("idle");

  useEffect(() => {
    if (state === "idle") return;
    const timer = window.setTimeout(() => setState("idle"), 2000);
    return () => window.clearTimeout(timer);
  }, [state]);

  return (
    <button
      type="button"
      className={className}
      title={title}
      onClick={(event) => {
        event.stopPropagation();
        void copyText(text).then((ok) => setState(ok ? "copied" : "error"));
      }}
    >
      {state === "copied" ? "已複製" : state === "error" ? "複製失敗" : label}
    </button>
  );
}
