import type { Browser, Page } from "playwright";
import { CONFIG } from "./config.ts";

export interface CaptureResult {
  rawWebm: string;
  trimSeconds: number;
}

// Smooth, readable glide (gentle start, gentle stop)
async function smoothGlideTo(
  page: Page,
  targetRatio: number,
  durationMs: number,
): Promise<void> {
  await page.evaluate(
    async ({ ratio, ms }: { ratio: number; ms: number }) => {
      const maxScroll =
        document.documentElement.scrollHeight - window.innerHeight;
      if (maxScroll <= 0) return;

      const startY = window.scrollY;
      const targetY = Math.round(maxScroll * ratio);
      const delta = targetY - startY;
      if (Math.abs(delta) < 1) return;

      const start = performance.now();

      await new Promise<void>((resolve) => {
        function step(now: number) {
          const t = Math.min((now - start) / ms, 1);
          // Cubic ease-in-out keeps text readable during movement
          const ease =
            t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

          window.scrollTo(0, startY + delta * ease);
          if (t < 1) requestAnimationFrame(step);
          else resolve();
        }
        requestAnimationFrame(step);
      });
    },
    { ratio: targetRatio, ms: durationMs },
  );
}

export async function capturePage(
  browser: Browser,
  url: string,
): Promise<CaptureResult | null> {
  const context = await browser.newContext({
    viewport: CONFIG.viewport,
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    recordVideo: {
      dir: CONFIG.tempDir,
      size: CONFIG.videoSize,
    },
  });

  const recordStart = Date.now();
  const page = await context.newPage();

  await page.addInitScript(() => {
    const style = document.createElement("style");
    style.textContent = `
      ::-webkit-scrollbar { display: none !important; }
      html, body {
        scrollbar-width: none !important;
        -ms-overflow-style: none !important;
        scroll-behavior: auto !important;
      }
    `;
    document.addEventListener("DOMContentLoaded", () => {
      document.head.appendChild(style);
    });
  });

  let trimSeconds = 0;

  try {
    await page.goto(url, { waitUntil: "networkidle", timeout: 30000 });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(400);

    trimSeconds = (Date.now() - recordStart) / 1000;

    const screens = await page.evaluate(
      () => document.documentElement.scrollHeight / window.innerHeight,
    );

    // 0.0s - 2.8s: Hero
    await page.waitForTimeout(2800);

    if (screens <= 2.8) {
      // Short page (~14s total)
      await smoothGlideTo(page, 0.5, 1800);
      await page.waitForTimeout(2400);

      await smoothGlideTo(page, 1.0, 1800);
      await page.waitForTimeout(3200);
    } else {
      // Standard / long page (~18s total)
      const swipeMs = screens >= 5 ? 2200 : 1800;

      // Services / core info
      await smoothGlideTo(page, 0.35, swipeMs);
      await page.waitForTimeout(2200);

      // Reviews / trust section
      await smoothGlideTo(page, 0.7, swipeMs);
      await page.waitForTimeout(2200);

      // Booking / WhatsApp CTA
      await smoothGlideTo(page, 1.0, swipeMs);
      await page.waitForTimeout(3200);
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`Capture failed for ${url}: ${msg}`);
    await context.close();
    return null;
  }

  const video = page.video();
  await context.close();

  if (!video) return null;
  return { rawWebm: await video.path(), trimSeconds };
}
