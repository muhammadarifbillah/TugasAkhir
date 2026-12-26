import { describe, expect, it } from "vitest";
import { Prisma } from "@/generated/prisma/client";
import { prefJson } from "./pref-json";

describe("prefJson", () => {
  it("maps null/undefined to DbNull so a cleared preference is persisted", () => {
    expect(prefJson(null)).toBe(Prisma.DbNull);
    expect(prefJson(undefined)).toBe(Prisma.DbNull);
  });

  it("passes through parsed preference objects", () => {
    expect(prefJson({ roles: ["guest"] })).toEqual({ roles: ["guest"] });
  });
});
