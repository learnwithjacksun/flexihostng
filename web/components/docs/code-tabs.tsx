import { type CodeLang, highlight, stripNotation } from "@/lib/highlight";
import CodeTabsClient from "./code-tabs-client";

export type CodeTab = { label: string; lang: CodeLang; code: string };

/**
 * Tabbed code samples. Every tab is highlighted on the server; the browser only switches between them.
 * Tabs with the same `group` stay in sync across the page (pick Python once, every example shows Python).
 */
export default async function CodeTabs({ tabs, title, group }: { tabs: CodeTab[]; title?: string; group?: string }) {
  const rendered = await Promise.all(
    tabs.map(async (t) => ({ label: t.label, html: await highlight(t.code, t.lang), copy: stripNotation(t.code) })),
  );
  return <CodeTabsClient tabs={rendered} title={title} group={group} />;
}
