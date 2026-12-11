import { transformerNotationDiff, transformerNotationHighlight } from "@shikijs/transformers";
import { createHighlighterCore, type HighlighterCore } from "shiki/core";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";
import { CODE_BG } from "./highlight-colors";

/** Code blocks sit on the brand ink instead of GitHub's background. */
export { CODE_BG };

/**
 * Server-side syntax highlighting (runs at build time for static pages: no highlighting JS reaches the browser).
 * Only the languages and theme the docs use are loaded.
 */
export type CodeLang = "bash" | "javascript" | "typescript" | "python" | "php" | "json" | "http";

export const LANG_LABEL: Record<CodeLang, string> = {
  bash: "Shell",
  javascript: "JavaScript",
  typescript: "TypeScript",
  python: "Python",
  php: "PHP",
  json: "JSON",
  http: "HTTP",
};

const THEME = "github-dark-default";

let highlighter: Promise<HighlighterCore> | null = null;

function getHighlighter() {
  highlighter ??= createHighlighterCore({
    themes: [import("shiki/themes/github-dark-default.mjs")],
    langs: [
      import("shiki/langs/bash.mjs"),
      import("shiki/langs/javascript.mjs"),
      import("shiki/langs/typescript.mjs"),
      import("shiki/langs/python.mjs"),
      import("shiki/langs/php.mjs"),
      import("shiki/langs/json.mjs"),
      import("shiki/langs/http.mjs"),
    ],
    engine: createJavaScriptRegexEngine(),
  });
  return highlighter;
}

/**
 * Highlighted HTML. Supports the line effects `// [!code highlight]`, `// [!code ++]`, `// [!code --]`
 * (use `#` in shell/Python); the markers are removed from the output.
 */
export async function highlight(code: string, lang: CodeLang) {
  // Shiki reads the clock while tokenizing; Cache Components only allows that inside a cached scope.
  // The output is fully determined by (code, lang), so caching it is exactly right.
  "use cache";
  const h = await getHighlighter();
  return h.codeToHtml(code.replace(/\s+$/, ""), {
    lang,
    theme: THEME,
    colorReplacements: { "#0d1117": CODE_BG },
    transformers: [transformerNotationHighlight(), transformerNotationDiff()],
  });
}

/** The code as a reader should copy it: without the [!code …] markers. */
export const stripNotation = (code: string) =>
  code
    .split("\n")
    .map((line) => line.replace(/\s*(?:\/\/|#)\s*\[!code [^\]]+\]\s*$/, ""))
    .join("\n")
    .replace(/\s+$/, "");
