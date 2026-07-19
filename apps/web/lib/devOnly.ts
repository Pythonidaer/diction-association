/** Local/dev tooling (syllable review queue) — never expose in production builds. */
export function isDevToolsEnabled(): boolean {
  return process.env.NODE_ENV !== "production";
}
