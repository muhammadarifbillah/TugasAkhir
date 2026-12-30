import { test } from "vitest";
import assert from "node:assert/strict";

import { completionGaps, getStageDefinition, isUxFinding, stageIsComplete, stageProgress, stepsTouchedByResult } from "./stages";

test("design asks for one BPMN process per business process", () => {
  const prompt = getStageDefinition("design").systemPromptTemplate;
  assert.match(prompt, /"processes"/);
  assert.match(prompt, /Analysis|requirements/i);
  assert.match(prompt, /"decision"/);
});

test("design is told that Stage 1 is its baseline", () => {
  assert.match(getStageDefinition("design").systemPromptTemplate, /approved result of Stage 1 and the baseline of this stage/);
});

test("analysis is incomplete until every sub-step is present", () => {
  assert.deepEqual(completionGaps("analysis", {}, {}), [
    "scope",
    "stack",
    "security",
    "data",
    "recommendations",
  ]);
});

test("analysis completes when all sub-steps are satisfied", () => {
  const spec = {
    analysis: {
      summary: "A login portal",
      recommendedStack: { languages: ["Next.js"] },
      securityRequirements: ["Hash passwords"],
      dataClassification: ["PII"],
    },
  };
  assert.deepEqual(completionGaps("analysis", spec, { recommendationCount: 3 }), []);
});

test("a used brief never waits for recommendations", () => {
  const analysis = {
    source: "brief",
    summary: "Shop",
    recommendedStack: { framework: "Laravel" },
    securityRequirements: ["Hash passwords"],
    dataClassification: ["PII"],
  };
  for (const recommendationCount of [0, 2, 3]) {
    assert.deepEqual(completionGaps("analysis", { analysis }, { recommendationCount }), []);
    assert.deepEqual(completionGaps("analysis", { analysis: { ...analysis, recommendedStack: undefined } }, { recommendationCount }), ["stack"]);
  }
  // The brief fills every other part at once, so only what is really empty is left to do.
  assert.equal(stageProgress("analysis", { analysis: { ...analysis, recommendedStack: undefined } }), 80);
  // Not used yet, and from before the brief: the rule of three stays.
  assert.ok(completionGaps("analysis", { analysis: { source: "brief", briefUsed: false } }, { recommendationCount: 3 }).includes("scope"));
  assert.deepEqual(completionGaps("analysis", { analysis: { ...analysis, source: undefined } }, { recommendationCount: 2 }), ["recommendations"]);
});

test("sequential lock: later steps stay locked while an earlier one is unmet", () => {
  const spec = {
    analysis: {
      recommendedStack: { languages: ["Next.js"] },
      securityRequirements: ["Hash passwords"],
      dataClassification: ["PII"],
    },
  };
  const gaps = completionGaps("analysis", spec, { recommendationCount: 3 });
  assert.equal(gaps[0], "scope");
});

test("testing score step accepts a scanner score", () => {
  const spec = {
    testing: {
      summary: "audit",
      findings: [{ severity: "low" }],
      fixedArtifacts: {},
      scanScore: 61,
    },
  };
  const gaps = completionGaps("testing", spec, { recommendationCount: 3 });
  assert.ok(!gaps.includes("score"));
});

test("design ui sub-step is met by a structured plan or by mockups", () => {
  const withPlan = { design: { uiPlan: { roles: [{ name: "Guest" }] } } };
  assert.ok(!completionGaps("design", withPlan, {}).includes("ui"));

  const withMockups = { design: { designScreens: [{ id: "a", html: "<html>x</html>" }] } };
  assert.ok(!completionGaps("design", withMockups, {}).includes("ui"));

  assert.ok(completionGaps("design", {}, {}).includes("ui"));
});

test("stepsTouchedByResult flags design sub-steps present in the result", () => {
  const ids = stepsTouchedByResult("design", {
    uiDesign: ["hero"],
    architecture: ["layers"],
    mermaid: ["graph TD"],
    recommendations: [{ title: "r" }],
  });
  assert.ok(ids.includes("ui"));
  assert.ok(ids.includes("architecture"));
  assert.ok(ids.includes("diagram"));
  assert.ok(ids.includes("recommendations"));
  assert.ok(!ids.includes("stride"));
});

test("stepsTouchedByResult returns only valid step ids", () => {
  assert.deepEqual(stepsTouchedByResult("analysis", { bogus: true }), []);
  assert.deepEqual(
    stepsTouchedByResult("design", { processes: [{ name: "Checkout", steps: [{ name: "Pay" }] }] }),
    ["diagram"],
  );
  assert.deepEqual(stepsTouchedByResult("analysis", { recommendedStack: {} }), ["stack"]);
});

test("getStageDefinition throws for an unknown stage", () => {
  assert.throws(() => getStageDefinition("nope"));
});

test("stage 1 marked completed cannot advance while a sub-step is still locked", () => {
  // Reported bug: the stage status says "completed" but the checklist still
  // shows security/data/recommendations locked, so the next stage must stay locked.
  const spec = {
    analysis: { summary: "Scope", recommendedStack: { languages: ["Next.js"] } },
  };
  const gaps = completionGaps("analysis", spec, { recommendationCount: 3 });
  assert.deepEqual(gaps, ["security", "data", "recommendations"]);
  assert.equal(stageIsComplete("completed", gaps), false);
});

test("stageIsComplete needs the completed status AND zero gaps", () => {
  assert.equal(stageIsComplete("completed", []), true);
  assert.equal(stageIsComplete("active", []), false);
  assert.equal(stageIsComplete("completed", ["security"]), false);
});

test("an audit that found nothing still satisfies the OWASP step", () => {
  const spec = {
    testing: {
      summary: "audit",
      findings: [],
      fixedArtifacts: {},
      scanScore: 100,
    },
  };
  assert.ok(!completionGaps("testing", spec, { recommendationCount: 3 }).includes("owasp"));
  assert.ok(completionGaps("testing", {}, { recommendationCount: 3 }).includes("owasp"));
});

test("a severe finding holds the remediation step whatever its category, until its file is fixed", () => {
  const held = (finding: object) =>
    completionGaps("testing", { testing: { findings: [finding], fixedArtifacts: { "src/fixed.ts": "1" }, scanScore: 90 } }, { recommendationCount: 3 }).includes("remediation");
  for (const severity of ["high", "critical"]) {
    for (const category of [undefined, "vulnerability", "ux", " UX "]) {
      const finding = { category, severity };
      assert.ok(!isUxFinding(finding));
      assert.ok(held({ ...finding, file: "src/api.ts" }));
      assert.ok(!held({ ...finding, file: "src/fixed.ts" }));
      assert.ok(held({ ...finding, file: "" }));
      // Every object has a "constructor".
      assert.ok(held({ ...finding, file: "constructor" }));
      assert.ok(!held(finding));
    }
  }
  for (const severity of ["low", "medium"]) assert.ok(!held({ category: "ux", severity, file: "src/api.ts" }));
});

test("only a low or medium finding with the mark is about accessibility and UX", () => {
  for (const finding of [{ category: "ux", severity: "low" }, { category: " UX ", severity: "Medium" }]) assert.ok(isUxFinding(finding));
  for (const finding of [{ category: "ux" }, { category: "ux", severity: "High" }, { category: "ux", severity: "urgent" }, { severity: "low" }, { category: "vulnerability", severity: "low" }]) {
    assert.ok(!isUxFinding(finding));
  }
});

test("open high/critical findings block the remediation step", () => {
  const modelFinding = {
    testing: {
      findings: [{ severity: "high", file: "src/api.ts" }],
      fixedArtifacts: {},
      scanScore: 90,
    },
  };
  assert.ok(
    completionGaps("testing", modelFinding, { recommendationCount: 3 }).includes("remediation"),
  );

  const fixedFile = {
    testing: {
      findings: [{ severity: "high", file: "src/api.ts" }],
      fixedArtifacts: { "src/api.ts": "// fixed" },
      scanScore: 90,
    },
  };
  assert.ok(
    !completionGaps("testing", fixedFile, { recommendationCount: 3 }).includes("remediation"),
  );

  const scanFinding = {
    testing: {
      findings: [],
      fixedArtifacts: {},
      scanScore: 90,
      scan: { counts: { critical: 2, high: 0, medium: 0, low: 0 } },
    },
  };
  assert.ok(
    completionGaps("testing", scanFinding, { recommendationCount: 3 }).includes("remediation"),
  );

  const clean = {
    testing: {
      findings: [{ severity: "low" }],
      fixedArtifacts: {},
      scanScore: 99,
      scan: { counts: { critical: 0, high: 0, medium: 1, low: 0 } },
    },
  };
  assert.ok(!completionGaps("testing", clean, { recommendationCount: 3 }).includes("remediation"));
});

test("documentation keywords do not satisfy development code steps", () => {
  const docsOnly = {
    codeArtifacts: {
      "README.md": "Uses bcrypt, Prisma, CSRF tokens, sessions and process.env.",
      "src/App.tsx": "export default function App() { return null; }",
    },
  };
  const gaps = completionGaps("development", docsOnly, { recommendationCount: 3 });
  for (const step of ["scaffold", "auth", "antiInjection", "secrets"]) {
    assert.ok(gaps.includes(step), `${step} must stay unmet`);
  }

  const realCode = {
    codeArtifacts: {
      "package.json": "{}",
      "src/App.tsx": "export default function App() { return null; }",
      "src/auth.ts": "import bcrypt from 'bcrypt'; const csrf = process.env.CSRF; prisma.$queryRaw;",
    },
  };
  const met = completionGaps("development", realCode, { recommendationCount: 3 });
  for (const step of ["auth", "antiInjection", "secrets"]) {
    assert.ok(!met.includes(step), `${step} should be met by code`);
  }
});

test("the design schema step requires an ERD or auth flow, not just tables", () => {
  const base = {
    design: {
      uiDesign: ["hero"],
      architecture: ["layers"],
      threatModel: [{ severity: "high" }],
      mermaid: ["graph TD"],
      databaseSchema: ["users(id)"],
    },
  };
  assert.ok(completionGaps("design", base, {}).includes("schema"));

  const withErd = { design: { ...base.design, erdDiagram: "erDiagram" } };
  assert.ok(!completionGaps("design", withErd, {}).includes("schema"));
});

test("the design schema step accepts an ERD the studio can build from the schema", () => {
  const design = {
    uiDesign: ["hero"],
    architecture: ["layers"],
    threatModel: [{ severity: "high" }],
    mermaid: ["graph TD"],
    databaseSchema: [
      "CREATE TABLE users (id UUID PRIMARY KEY, email VARCHAR(255) NOT NULL);",
      "CREATE TABLE projects (id UUID PRIMARY KEY, user_id UUID REFERENCES users(id), name TEXT);",
    ],
  };
  assert.ok(!completionGaps("design", { design }, {}).includes("schema"));
});

test("analysis prompt carries the project brief and UI preferences", () => {
  const prompt = getStageDefinition("analysis").systemPromptTemplate;
  assert.match(prompt, /\{\{SCOPE_REQUIREMENTS\}\}/);
  assert.match(prompt, /\{\{UI_PREFERENCES\}\}/);
});
