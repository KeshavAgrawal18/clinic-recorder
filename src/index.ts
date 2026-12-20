import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { CONFIG, loadTargets } from "./config.ts";
import { capturePage } from "./recorder.ts";
import { convertToMp4 } from "./video.ts";

async function main(): Promise<void> {
  const { baseUrl, date, slugs } = loadTargets();

  if (slugs.length === 0) {
    console.log(`No slugs found for ${date} in targets.json.`);
    return;
  }

  const dateOutDir = path.join(CONFIG.outDir, date);
  fs.mkdirSync(dateOutDir, { recursive: true });

  const pendingSlugs = slugs.filter((slug) => {
    const finalMp4 = path.join(dateOutDir, `${slug}.mp4`);
    if (fs.existsSync(finalMp4)) {
      console.log(`Skipping ${slug} (already exists).`);
      return false;
    }
    return true;
  });

  if (pendingSlugs.length === 0) {
    console.log(`All videos for ${date} are already generated.`);
    return;
  }

  fs.mkdirSync(CONFIG.tempDir, { recursive: true });

  const browser = await chromium.launch({ headless: true });

  try {
    for (const slug of pendingSlugs) {
      console.log(`Recording ${slug}...`);
      const result = await capturePage(browser, `${baseUrl}/${slug}`);
      if (!result) continue;

      const finalMp4 = path.join(dateOutDir, `${slug}.mp4`);
      convertToMp4(result.rawWebm, finalMp4, result.trimSeconds);
      console.log(`Saved: videos/${date}/${slug}.mp4`);
    }
  } finally {
    await browser.close();
    fs.rmSync(CONFIG.tempDir, { recursive: true, force: true });
  }

  console.log("Batch complete.");
}

main();
