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

  test("audit data layer and views drop IP and raw details", () => {
    const data = read("src/lib/admin-data.ts");
    expect(data).not.toContain("ipAddress");
    expect(data).not.toContain("details: true");

    for (const path of [
      "src/app/[lang]/admin/(panel)/audit/page.tsx",
      "src/app/[lang]/admin/(panel)/page.tsx",
      "src/app/[lang]/admin/(panel)/users/[id]/page.tsx",
      "src/app/[lang]/admin/(panel)/projects/[id]/page.tsx",
    ]) {
      const src = read(path);
      expect(src).not.toContain("AuditDetails");
      expect(src).not.toContain("ipAddress");
    }
  });

  test("audit export omits IP and raw details", () => {
    const route = read("src/app/[lang]/admin/(panel)/export/download/route.ts");
    const audit = route.slice(route.indexOf('type === "audit"'), route.indexOf('type === "users"'));
    expect(audit).not.toContain("colIp");
    expect(audit).not.toContain("colDetails");
    expect(audit).not.toContain("row.ipAddress");
    expect(audit).not.toContain("JSON.stringify(row.details)");
  });

  test("project data layer and page drop description, repo links, and file paths", () => {
    const data = read("src/lib/admin-data.ts");
    expect(data).not.toContain("githubRepoUrl");
    expect(data).not.toContain("githubPrUrl");
    expect(data).not.toContain("githubBranch");
    expect(data).not.toContain("description: true");

    const page = read("src/app/[lang]/admin/(panel)/projects/[id]/page.tsx");
    expect(page).not.toContain("project.description");
    expect(page).not.toContain("githubRepoUrl");
    expect(page).not.toContain("githubPrUrl");
    expect(page).not.toContain("githubBranch");
    expect(page).not.toContain("item.filePath");
  });

  test("security views show counts without titles, tools, locations, or CWE", () => {
    const data = read("src/lib/admin-data.ts");
    expect(data).not.toContain("securityTools");
    expect(data).not.toContain("cwe: true");
    expect(data).not.toContain("owasp: true");
    expect(data).not.toContain("filePath: true");
    expect(data).not.toContain("line: true");
    expect(data).not.toContain("tool: true");

    const security = read("src/app/[lang]/admin/(panel)/security/page.tsx");
    for (const token of [
      "finding.title",
      "finding.filePath",
      "finding.cwe",
      "finding.owasp",
      "finding.tool",
      "searchFindings",
      "filterTool",
      "securityTools",
    ]) {
      expect(security).not.toContain(token);
    }

    const userDetail = read("src/app/[lang]/admin/(panel)/users/[id]/page.tsx");
    expect(userDetail).not.toContain("finding.title");
    expect(userDetail).not.toContain("finding.tool");

    const projectDetail = read("src/app/[lang]/admin/(panel)/projects/[id]/page.tsx");
    expect(projectDetail).not.toContain("finding.title");
    expect(projectDetail).not.toContain("finding.filePath");
    expect(projectDetail).not.toContain("finding.cwe");
    expect(projectDetail).not.toContain("finding.owasp");
    expect(projectDetail).not.toContain("finding.tool");
  });
});
