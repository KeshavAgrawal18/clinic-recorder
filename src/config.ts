import fs from "node:fs";
import path from "node:path";

interface RawTargetsFile {
  baseUrl: string;
  slugs: Record<string, string[]>;
}

export interface TargetsConfig {
  baseUrl: string;
  date: string;
  slugs: string[];
}

export const CONFIG = {
  heroHoldMs: 3000,
  scrollMs: 9000,
  bottomHoldMs: 3000,
  viewport: { width: 430, height: 932 },
  videoSize: { width: 430, height: 932 }, // Must match viewport 1:1
  outputSize: { width: 860, height: 1864 }, // Clean 2x HD export for WhatsApp
  targetsPath: path.resolve("./targets.json"),
  outDir: path.resolve("./videos"),
  tempDir: path.resolve("./temp_webm"),
} as const;

export function loadTargets(): TargetsConfig {
  if (!fs.existsSync(CONFIG.targetsPath)) {
    throw new Error("Missing targets.json in project root.");
  }

  const parsed = JSON.parse(
    fs.readFileSync(CONFIG.targetsPath, "utf-8"),
  ) as Partial<RawTargetsFile>;

  if (
    !parsed.baseUrl ||
    !parsed.slugs ||
    typeof parsed.slugs !== "object" ||
    Array.isArray(parsed.slugs)
  ) {
    throw new Error(
      'targets.json must include a "baseUrl" string and a date-keyed "slugs" object.',
    );
  }

  const today = new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD in local time
  const todaySlugs = parsed.slugs[today] ?? [];

  if (!Array.isArray(todaySlugs)) {
    throw new Error(`targets.json "slugs.${today}" must be an array.`);
  }

  return {
    baseUrl: parsed.baseUrl.replace(/\/+$/, ""),
    date: today,
    slugs: todaySlugs.map((s) => s.trim().replace(/^\/+/, "")).filter(Boolean),
  };
}
