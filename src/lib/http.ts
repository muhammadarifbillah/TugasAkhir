import { NextResponse } from "next/server";

export type ParsedJson<T = unknown> =
  | { ok: true; data: T }
  | { ok: false; response: NextResponse };

/** Parses a JSON request body safely so malformed JSON returns HTTP 400 instead of 500. */
export async function parseJsonBody<T = unknown>(request: Request): Promise<ParsedJson<T>> {
  try {
    const data = (await request.json()) as T;
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ error: "Invalid JSON body", code: "INVALID_INPUT" }, { status: 400 }),
    };
  }
}
