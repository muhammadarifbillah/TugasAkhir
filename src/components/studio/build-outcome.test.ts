import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = readFileSync("src/components/studio/studio-workspace.tsx", "utf8");

describe("M4: a build whose reply could not be parsed is not a success", () => {
  it("without a structured result the warning shows and the plan stays open", () => {
    const branch = source.slice(source.indexOf("if (plan) {", source.indexOf("applyStageResult(data.result);")));
    expect(branch).toMatch(/^if \(plan\) \{\s*if \(!data\.result\) \{\s*setStructuredWarning\(true\);\s*\} else \{/);
    const failed = branch.slice(0, branch.indexOf("} else {"));
    expect(failed).not.toContain("setBuildResult");
    expect(failed).not.toContain("buildComplete");
    expect(failed).not.toContain("setActivePlan(null)");
  });
});
