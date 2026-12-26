import { Prisma } from "@/generated/prisma/client";

/**
 * Prisma ignores `undefined` in update data, so clearing an optional Json column
 * needs `DbNull`; otherwise the old value would silently stay in place.
 */
export function prefJson(value: unknown): Prisma.InputJsonValue | typeof Prisma.DbNull {
  return value === null || value === undefined ? Prisma.DbNull : (value as Prisma.InputJsonValue);
}
