import { CODE_BG, type CodeLang, LANG_LABEL, highlight, stripNotation } from "@/lib/highlight";
import CopyCode from "./copy-code";

/** A highlighted code block (rendered on the server) with a title bar and a copy button. */
export default async function CodeBlock({
  code,
  lang,
  title,
  className = "",
}: {
  code: string;
  lang: CodeLang;
  title?: string;
  className?: string;
}) {
  const html = await highlight(code, lang);
  return (
    <div className={`code-surface overflow-hidden rounded-2xl border border-white/10 ${className}`} style={{ backgroundColor: CODE_BG }}>
      <div className="flex items-center justify-between gap-3 border-b border-white/10 py-1.5 pl-4 pr-2">
        <span className="truncate text-xs font-medium text-white/60">{title ?? LANG_LABEL[lang]}</span>
        <CopyCode text={stripNotation(code)} />
      </div>
      <div className="shiki-wrap" dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}
