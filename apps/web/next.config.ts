import type { NextConfig } from "next";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

function loadRootEnv(): void {
  const rootEnv = path.join(__dirname, "../../.env");
  if (!existsSync(rootEnv)) return;
  for (const line of readFileSync(rootEnv, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = value;
  }
}

loadRootEnv();

const nextConfig: NextConfig = {
  transpilePackages: ["@diction/database", "@diction/shared"],
  outputFileTracingRoot: path.join(__dirname, "../.."),
};

export default nextConfig;
