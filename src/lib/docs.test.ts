import { test } from "vitest";
import assert from "node:assert/strict";

import {
  buildDevelopmentBook,
  buildSecurityWorkflowYaml,
  buildTraceabilityMatrix,
  type TraceRequirement,
} from "./docs";

function req(partial: Partial<TraceRequirement> & { reqId: string }): TraceRequirement {
  return {
    text: `Requirement ${partial.reqId}`,
    nistControl: null,
    links: [],
    ...partial,
  };
}

test("marks a requirement Implemented when the link status is implemented", () => {
  const md = buildTraceabilityMatrix({
    name: "Demo",
    currentVersion: "v1.0",
    requirements: [
      req({
        reqId: "REQ-SEC-001",
        nistControl: { taskCode: "PW.4.1", title: "Secure coding", iso27001Mapping: ["A.8.28"] },
        links: [
          {
            filePath: "src/auth.ts",
            stageCode: "development",
            status: "implemented",
            recommendation: { isApplied: false, nistControl: { taskCode: "PW.4.1" } },
          },
        ],
      }),
    ],
  });

  assert.match(md, /REQ-SEC-001/);
  assert.match(md, /PW\.4\.1/);
  assert.match(md, /A\.8\.28/);
  assert.match(md, /src\/auth\.ts/);
  assert.match(md, /\| Change applied \|/);
  assert.doesNotMatch(md, /Implemented/);
  assert.match(md, /Statuses: Change applied = an AI change was written to a linked file;/);
});

test("a link the scan verified reads as verified by scan, never as implemented", () => {
  const requirements = [
    req({
      reqId: "REQ-SEC-005",
      nistControl: { taskCode: "PW.5.1", title: "Secure coding", iso27001Mapping: ["A.8.28"] },
      links: [
        {
          filePath: "src/api.ts",
          stageCode: "testing",
          status: "verified",
          recommendation: { isApplied: true, nistControl: { taskCode: "PW.5.1" } },
        },
      ],
    }),
  ];
  const md = buildTraceabilityMatrix({ name: "Demo", currentVersion: "v1.0", requirements });
  assert.match(md, /\| Verified by scan \(no high\/critical\) \|/);
  assert.match(md, /- \*\*Verified by scan \(no high\/critical\):\*\* 1/);
  assert.doesNotMatch(md, /Implemented/);

  const book = buildDevelopmentBook({
    name: "Demo",
    currentVersion: "v1.0",
    outputLanguage: "id",
    globalSpec: {},
    projectStages: [],
    requirements,
  } as unknown as Parameters<typeof buildDevelopmentBook>[0]);
  assert.match(book, /\| REQ-SEC-005 \| PW\.5\.1 \| Verified by scan \(no high\/critical\) \|/);
  assert.doesNotMatch(book, /Implemented/);
});

test("a recommendation flagged applied alone does not mark a requirement Implemented", () => {
  const md = buildTraceabilityMatrix({
    name: "Demo",
    currentVersion: "v1.0",
    requirements: [
      req({
        reqId: "REQ-SEC-009",
        links: [
          {
            filePath: "src/auth.ts",
            stageCode: "development",
            status: "recommended",
            recommendation: { isApplied: true, nistControl: null },
          },
        ],
      }),
    ],
  });

  assert.match(md, /\| Partial \|/);
  assert.doesNotMatch(md, /\| Change applied \|/);
});

test("marks a requirement Partial when a link exists but is not applied", () => {
  const md = buildTraceabilityMatrix({
    name: "Demo",
    currentVersion: "v1.0",
    requirements: [
      req({
        reqId: "REQ-SEC-002",
        links: [
          {
            filePath: "src/db.ts",
            stageCode: "development",
            status: "recommended",
            recommendation: { isApplied: false, nistControl: { taskCode: "PW.7.1" } },
          },
        ],
      }),
    ],
  });

  assert.match(md, /\| Partial \|/);
  assert.match(md, /PW\.7\.1/);
});

test("marks a requirement Gap when it has no links and lists it under Gaps", () => {
  const md = buildTraceabilityMatrix({
    name: "Demo",
    currentVersion: "v1.0",
    requirements: [req({ reqId: "REQ-SEC-003", text: "Encrypt PII at rest" })],
  });

  assert.match(md, /\| Gap \|/);
  assert.match(md, /REQ-SEC-003/);
  assert.match(md, /Encrypt PII at rest/);
  assert.match(md, /## Gaps/);
});

test("reports zero gaps when every requirement is implemented", () => {
  const md = buildTraceabilityMatrix({
    name: "Demo",
    currentVersion: "v1.0",
    requirements: [
      req({
        reqId: "REQ-SEC-001",
        links: [
          {
            filePath: "a.ts",
            stageCode: "development",
            status: "implemented",
            recommendation: { isApplied: true, nistControl: null },
          },
        ],
      }),
    ],
  });

  assert.match(md, /- None\. Every requirement has at least one linked recommendation and no scan issue\./);
  assert.doesNotMatch(md, /mapped to at least one implementation/);
});

test("marks a requirement Issue when the scanner flags its NIST task", () => {
  const md = buildTraceabilityMatrix({
    name: "Demo",
    currentVersion: "v1.0",
    requirements: [
      req({
        reqId: "REQ-SEC-004",
        nistControl: { taskCode: "PW.5.1", title: "Secure coding", iso27001Mapping: ["A.8.28"] },
        links: [
          {
            filePath: "src/api.ts",
            stageCode: "development",
            status: "issue",
            recommendation: { isApplied: true, nistControl: { taskCode: "PW.5.1" } },
          },
        ],
      }),
    ],
  });

  assert.match(md, /\| Issue \|/);
  assert.match(md, /REQ-SEC-004/);
  assert.match(md, /scanner reported high\/critical findings/);
});

test("development book covers every stage and avoids compliance claims", () => {
  const projectFixture = {
    name: "Demo",
    description: "Toko online",
    template: "e-commerce",
    scopeRequirements: "Checkout",
    uiPreferences: "",
    outputLanguage: "id",
    currentVersion: "v1.0",
    status: "in_progress",
    globalSpec: {
      analysis: {
        summary: "Demo",
        recommendedStack: { framework: "Next.js" },
        securityRequirements: ["Hash"],
        dataClassification: ["PII"],
        roles: ["Buyer"],
      },
    },
    projectStages: [],
    requirements: [],
  } as unknown as Parameters<typeof buildDevelopmentBook>[0];

  const book = buildDevelopmentBook(projectFixture);
  for (const heading of [
    "Project Brief",
    "Analysis",
    "Design",
    "Development",
    "Testing",
    "Traceability",
    "Deployment",
    "Limitations",
  ]) {
    assert.match(book, new RegExp(`## ${heading}`));
  }
  assert.doesNotMatch(book, /certified|100% secure|fully compliant/i);
});

test("security workflow limits token permissions and pins every action to a commit SHA", () => {
  const yaml = buildSecurityWorkflowYaml([]);
  assert.match(yaml, /^permissions:\n {2}contents: read\n {2}security-events: write$/m);
  const uses = [...yaml.matchAll(/uses:\s*(\S+)/g)].map((m) => m[1]);
  assert.ok(uses.length > 0);
  for (const ref of uses) assert.match(ref, /@[0-9a-f]{40}$/, ref);
});

test("security workflow never swallows scanner failures and runs Semgrep", () => {
  const yaml = buildSecurityWorkflowYaml(["package.json", "requirements.txt"]);
  assert.doesNotMatch(yaml, /\|\|\s*true/);
  assert.match(yaml, /semgrep/);
});

test("security workflow runs both scanners and both SARIF uploads even after an earlier step fails", () => {
  const yaml = buildSecurityWorkflowYaml(["package.json"]);
  for (const step of ["Run Semgrep", "Run Trivy scanner"]) {
    assert.ok(yaml.includes(`      - name: ${step}\n        if: always()\n`), step);
  }
  // An upload without its SARIF file would fail with a misleading "Path does not exist".
  for (const [step, file] of [
    ["Upload Trivy SARIF to GitHub Security tab", "trivy-results.sarif"],
    ["Upload Semgrep SARIF to GitHub Security tab", "semgrep.sarif"],
  ]) {
    assert.ok(yaml.includes(`      - name: ${step}\n        if: always() && hashFiles('${file}') != ''\n`), step);
  }
});

test("security workflow adds npm audit and pip-audit only when the manifests exist", () => {
  const none = buildSecurityWorkflowYaml(["src/index.ts"]);
  assert.doesNotMatch(none, /npm audit/);
  assert.doesNotMatch(none, /pip-audit/);

  const node = buildSecurityWorkflowYaml(["package.json"]);
  assert.match(node, /npm audit/);
  assert.doesNotMatch(node, /pip-audit/);

  for (const manifest of ["requirements.txt", "pyproject.toml"]) {
    const py = buildSecurityWorkflowYaml([manifest]);
    assert.match(py, /pip-audit/);
    assert.doesNotMatch(py, /npm audit/);
  }
});
