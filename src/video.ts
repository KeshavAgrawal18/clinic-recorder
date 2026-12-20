import ffmpegStatic from "ffmpeg-static";
import { execFileSync } from "node:child_process";
import fs from "node:fs";

const ffmpegPath: string | null =
  typeof ffmpegStatic === "string"
    ? ffmpegStatic
    : ((ffmpegStatic as unknown as { default?: string | null })?.default ??
      null);

export function convertToMp4(
  rawWebm: string,
  outputMp4: string,
  trimSeconds: number,
): void {
  if (!ffmpegPath) throw new Error("ffmpeg-static binary not found");

  execFileSync(
    ffmpegPath,
    [
      "-y",
      "-i", rawWebm,
      "-ss", trimSeconds.toFixed(2),
      "-c:v", "libx264",
      "-r", "30",
      "-pix_fmt", "yuv420p",
      "-crf", "19",
      "-preset", "medium",
      "-movflags", "+faststart",
      outputMp4,
    ],
    { stdio: "ignore" },
  );

  fs.unlinkSync(rawWebm);
}
