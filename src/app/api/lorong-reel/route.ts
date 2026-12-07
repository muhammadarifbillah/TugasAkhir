import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { NextResponse } from "next/server";
import { rateLimitedByIp } from "@/lib/rate-limit";

/**
 * Dev-only sink for the lab recorder: it posts one film's WebM here and the
 * clip lands in public/videos/lorong/, so re-recording needs no manual copy.
 */
export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production") {
    return new NextResponse(null, { status: 404 });
  }

  if (rateLimitedByIp("lorong-reel", 5, 60_000)) {
    return NextResponse.json({ error: "Too many requests. Try again in a minute." }, { status: 429 });
  }

  const body = (await request.json()) as { stage?: number; lang?: string; base64?: string };
  const stage = Number(body.stage);
  if (!body.base64 || ![1, 2, 3, 4, 5].includes(stage)) {
    return NextResponse.json({ error: "stage 1-5 and base64 are required" }, { status: 400 });
  }

  const name = `stage-${stage}${body.lang === "en" ? "-en" : ""}.webm`;
  const dir = join(process.cwd(), "public", "videos", "lorong");
  const bytes = Buffer.from(body.base64, "base64");
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, name), bytes);
  return NextResponse.json({ name, bytes: bytes.length });
}
