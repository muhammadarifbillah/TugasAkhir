import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

describe("admin privacy", () => {
  test("users data layer and pages drop key secrets, labels, model names, and user names", () => {
    const data = read("src/lib/admin-data.ts");
    expect(data).not.toContain("keyMasked");
    expect(data).not.toContain("modelName");
    expect(data).not.toContain("label: true");
    expect(data).not.toContain("u.name");
    expect(data).not.toContain("githubUsername: user.githubUsername");

    const userSelect = data.slice(
      data.indexOf("const user = await prisma.user.findUnique"),
      data.indexOf("if (!user) return null"),
    );
    expect(userSelect).not.toMatch(/\bname:\s*true/);

    const list = read("src/app/[lang]/admin/(panel)/users/page.tsx");
    expect(list).not.toContain("user.name");

    const detail = read("src/app/[lang]/admin/(panel)/users/[id]/page.tsx");
    expect(detail).not.toContain("user.name");
    expect(detail).not.toContain("keyMasked");
    expect(detail).not.toContain("key.label");
    expect(detail).not.toContain("model.modelName");
  });

  test("users export and API key audit leave out names and labels", () => {
    const route = read("src/app/[lang]/admin/(panel)/export/download/route.ts");
    const users = route.slice(route.indexOf('type === "users"'), route.indexOf('type === "projects"'));
    expect(users).not.toContain("colName");
    expect(users).not.toContain("row.name");

    const keys = read("src/app/api/keys/route.ts");
    const start = keys.indexOf('"ADD_API_KEY"');
    expect(keys.slice(start, keys.indexOf("return NextResponse.json", start))).not.toContain("label");
  });
});
