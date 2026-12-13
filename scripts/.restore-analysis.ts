// Restores analysis fields that an older persist bug overwrote with null/[]:
// takes the newest analysis-stage assistant message whose stage_result carries
// a stack, and writes back only the fields that are currently empty.
// Usage: npx tsx --tsconfig ./tsconfig.json scripts/.restore-analysis.ts <projectId> [--write] [--from=<projectId>]
import "dotenv/config";
import { prisma } from "@/lib/prisma";
import { analysisKnowledge, parseStageResult } from "@/lib/ai/result";

async function main() {
  const args = process.argv.slice(2);
  const projectId = args.find((a) => !a.startsWith("--"));
  if (!projectId) throw new Error("usage: <projectId> [--write] [--from=<projectId>]");
  const write = args.includes("--write");
  const sourceId = args.find((a) => a.startsWith("--from="))?.slice(7) ?? projectId;

  const project = await prisma.project.findUniqueOrThrow({ where: { id: projectId } });
  const spec = (project.globalSpec as Record<string, unknown> | null) ?? {};
  const analysis = (spec.analysis as Record<string, unknown> | undefined) ?? {};

  const messages = await prisma.message.findMany({
    where: {
      role: "assistant",
      chat: { projectStage: { projectId: sourceId, stage: { code: "analysis" } } },
    },
    orderBy: { createdAt: "desc" },
    select: { id: true, createdAt: true, content: true },
  });

  for (const m of messages) {
    const result = parseStageResult(m.content);
    if (!result?.recommendedStack) continue;
    const found = analysisKnowledge(result);
    const restore: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(found)) {
      const current = analysis[key];
      const empty = current == null || (Array.isArray(current) && current.length === 0);
      if (empty) restore[key] = value;
    }
    console.log(
      JSON.stringify({ source: m.id, at: m.createdAt, restoring: Object.keys(restore), write }),
    );
    if (write && Object.keys(restore).length > 0) {
      await prisma.project.update({
        where: { id: projectId },
        data: { globalSpec: { ...spec, analysis: { ...analysis, ...restore } } as never },
      });
      console.log("written");
    }
    return;
  }
  console.log("no assistant message with a recommended stack was found");
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
