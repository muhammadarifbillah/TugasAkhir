import { NextResponse } from "next/server";
import type { z } from "zod";

export type ParsedJson<T = unknown> =
  | { ok: true; data: T }
  | { ok: false; response: NextResponse };

const invalid = (error: string) => NextResponse.json({ error, code: "INVALID_INPUT" }, { status: 400 });

/**
 * Parses a JSON request body safely so malformed JSON returns HTTP 400 instead of 500.
 * With a schema, a body that does not match it is a 400 too (first issue as the message).
 */
export async function parseJsonBody<T = unknown>(request: Request): Promise<ParsedJson<T>>;
export async function parseJsonBody<S extends z.ZodType>(request: Request, schema: S): Promise<ParsedJson<z.output<S>>>;
export async function parseJsonBody(request: Request, schema?: z.ZodType): Promise<ParsedJson> {
  let data: unknown;
  try {
    data = await request.json();
  } catch {
    return { ok: false, response: invalid("Invalid JSON body") };
  }
  if (!schema) return { ok: true, data };
  const parsed = schema.safeParse(data);
  if (!parsed.success) return { ok: false, response: invalid(parsed.error.issues[0]?.message ?? "Invalid input") };
  return { ok: true, data: parsed.data };
}
