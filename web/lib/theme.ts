/**
 * Theme handling. The theme lives in `<html data-theme>`; the user's choice is saved in localStorage ("theme"),
 * falling back to the system preference.
 *
 * Marketing pages (the landing page group) always render light: keep this list in sync with app/(marketing).
 */
export const LIGHT_ONLY_PATHS = ["/", "/terms", "/privacy", "/docs"];

/** Runs in <head> before first paint, so no page flashes the wrong theme. */
export const themeInitScript = `try{var d=document.documentElement;if(${JSON.stringify(LIGHT_ONLY_PATHS)}.indexOf(location.pathname)>-1){d.dataset.theme="light"}else{var t=localStorage.getItem("theme");if(!t&&matchMedia("(prefers-color-scheme: dark)").matches)t="dark";if(t)d.dataset.theme=t}}catch(e){}`;

/** The user's saved theme, or the system preference. Browser only. */
export function preferredTheme(): "light" | "dark" {
  try {
    const saved = localStorage.getItem("theme");
    if (saved === "light" || saved === "dark") return saved;
  } catch {}
  return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}
