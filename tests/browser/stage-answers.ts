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
  processes: [
    {
      name: "Publish a note", description: "From a draft to a note everyone can read.", start: "Has something to share", end: "Note is public",
      steps: [
        { id: "s1", name: "Write the note", actor: "Admin", type: "user", data: [{ name: "draft", access: "write", kind: "document" }] },
        { id: "s2", name: "Check the note", actor: "System", type: "system", data: [{ name: "notes", access: "read", kind: "store" }] },
        { id: "s3", name: "Is it valid?", actor: "System", type: "decision", next: [{ to: "s5", label: "Yes" }, { to: "s4", label: "No" }] },
        { id: "s4", name: "Show what is wrong", actor: "System", type: "system", next: [{ to: "s1" }] },
        { id: "s5", name: "Save the note", actor: "System", type: "system", data: [{ name: "notes", access: "write", kind: "store" }] },
        { id: "s6", name: "Read the note", actor: "Guest", type: "user" },
      ],
    },
  ],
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

export const QUESTION: Reply = {
  type: "plan",
  summary: "",
  actions: [],
  choices: { question: "How do visitors sign in?", options: [{ label: "Email", value: "Use email and password.", recommended: true }, { label: "Google" }] },
};
/** A plan as models write it when they do not keep to the format. */
export const LOOSE_PLAN: Reply = {
  plan: {
    summary: "Write down the scope.",
    actions: [
      { step: "1", description: "Describe who uses the site.", files: ["scope.json"], impact: "The scope is clear.", subStep: null },
      { step: "1", description: "List what it must do." },
    ],
  },
};
/** A build of it whose file is an object instead of text. */
export const SCOPE = { audience: "A small team", pages: ["Home", "Notes"] };
export const LOOSE_BUILD: Reply = { ...(DESIGN as object), codeArtifacts: { "scope.json": SCOPE } };

/** The same without recommendations, for which the app then asks once more. */
export const BARE_BUILD: Reply = { ...(LOOSE_BUILD as object), recommendations: [] };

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
