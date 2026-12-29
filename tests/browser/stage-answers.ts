import type { Reply } from "./stub-model";

const LARAVEL = { languages: ["PHP"], framework: "Laravel", database: "MySQL" };
/** A full answer to a check of the whole brief. */
export const ANSWER: Reply = {
  idea: {},
  roles: ["Proofreader"],
  recommendedStack: LARAVEL,
  extraRequirements: ["Keep a log of deleted notes for 30 days."],
  dataClassification: [],
  recommendations: [
    { category: "vulnerability", severity: "high", title: "Admins share one login", content: "Give every admin an account of their own.", nistTask: "PW.1.1", basis: ["needs.roles.admin"] },
    { category: "architecture", severity: "low", title: "[innovation] Offline reading", content: "Keep the last notes on the device.", basis: ["feature.posts"] },
  ],
};
export const NOTHING: Reply = { idea: {}, roles: [], recommendedStack: null, extraRequirements: [], dataClassification: [], recommendations: [] };

const recommendations = ["Limit login attempts", "Log every login", "Encrypt the backups"].map((title) => ({ category: "architecture", severity: "low", title, content: title, nistTask: "PW.1.1" }));
/** A full answer in the design stage. */
export const DESIGN: Reply = {
  uiDesign: ["A page with all notes."],
  architecture: ["Browser, server and database."],
  threatModel: [{ threat: "Someone guesses a password", likelihood: "medium", impact: "high", mitigation: "Limit login attempts." }],
  mermaid: ["flowchart TD\n  A[Browser] --> B[Server]"],
  databaseSchema: ["notes(id uuid primary key, title text)"],
  erdDiagram: "erDiagram\n  NOTES {\n    uuid id\n  }",
  recommendations,
};
const CODE = {
  "package.json": "{}",
  "src/app/page.tsx": "export default function Page() { return <h1>Notes</h1>; }",
  "src/lib/auth.ts": "// bcrypt hash, session cookie and csrf token\nexport const user = (id: string) => prisma.user.findUnique({ where: { id } });",
};
export const DEVELOPMENT: Reply = { codeArtifacts: CODE, recommendations };
export const TESTING: Reply = { findings: [], securityScore: 90, fixedArtifacts: CODE, recommendations };
export const HANDOVER: Reply = { manualBook: "# Manual", complianceReport: "# Report", releaseChecklist: ["Turn on backups."], recommendations };

/** A plan that is taller than the chat. */
export const PLAN: Reply = {
  type: "plan",
  summary: "Build the pages one by one.",
  actions: Array.from({ length: 8 }, (_, i) => ({
    step: i + 1,
    description: `Build page ${i + 1} with its list, its form and its empty state.`,
    files: [`src/components/${"VeryLongComponentName".repeat(3)}${i}.tsx`],
    impact: "Visitors can open it.",
  })),
  estimatedSubSteps: ["ui"],
};
