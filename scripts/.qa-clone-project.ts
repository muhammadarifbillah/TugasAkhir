// Clones a source project into a QA copy owned by the admin account so the
// plan 1-3 features can be checked in the browser without touching owner data.
// Usage: npx tsx --tsconfig ./tsconfig.json scripts/.qa-clone-project.ts <sourceProjectId> <targetEmail>
import "dotenv/config";
import { prisma } from "@/lib/prisma";

async function main() {
  const [sourceId, email] = process.argv.slice(2);
  if (!sourceId || !email) throw new Error("usage: <sourceProjectId> <targetEmail>");

  const user = await prisma.user.findUniqueOrThrow({ where: { email } });
  const src = await prisma.project.findUniqueOrThrow({
    where: { id: sourceId },
    include: {
      projectStages: { include: { recommendations: true } },
      requirements: { include: { links: true } },
      findings: true,
    },
  });

  const spec = (src.globalSpec as Record<string, unknown> | null) ?? {};
  const design = (spec.design as Record<string, unknown> | undefined) ?? {};
  const globalSpec = {
    ...spec,
    design: {
      ...design,
      processes: [
        {
          name: "Pendaftaran kursus",
          description: "Siswa mendaftar dan membayar kursus.",
          steps: [
            { name: "Pilih kursus", actor: "Siswa" },
            { name: "Isi data diri", actor: "Siswa" },
            { name: "Bayar", actor: "Siswa" },
            { name: "Verifikasi pembayaran", actor: "Admin" },
          ],
        },
        {
          name: "Unggah materi",
          steps: [
            { name: "Buat modul", actor: "Pengajar" },
            { name: "Unggah video", actor: "Pengajar" },
            { name: "Terbitkan", actor: "Admin" },
          ],
        },
      ],
    },
  };

  const copy = await prisma.project.create({
    data: {
      userId: user.id,
      name: `QA Plan 1-3 (${src.name})`,
      description: src.description,
      status: src.status,
      currentStageIndex: src.currentStageIndex,
      currentVersion: src.currentVersion,
      outputLanguage: src.outputLanguage,
      template: src.template,
      scopeRequirements: src.scopeRequirements,
      uiPreferences: src.uiPreferences,
      targets: src.targets,
      languagePlan: src.languagePlan ?? undefined,
      globalSpec,
    },
  });

  const recIdMap = new Map<string, string>();
  for (const ps of src.projectStages) {
    const stage = await prisma.projectStage.create({
      data: {
        projectId: copy.id,
        stageId: ps.stageId,
        status: ps.status,
        startedAt: ps.startedAt,
        completedAt: ps.completedAt,
        completionPercentage: ps.completionPercentage,
      },
    });
    for (const rec of ps.recommendations) {
      const created = await prisma.aiRecommendation.create({
        data: {
          projectStageId: stage.id,
          category: rec.category,
          severity: rec.severity,
          nistControlId: rec.nistControlId,
          title: rec.title,
          content: rec.content,
          suggestedCode: rec.suggestedCode,
          filePath: rec.filePath,
          requirementIds: rec.requirementIds,
          isApplied: rec.isApplied,
        },
      });
      recIdMap.set(rec.id, created.id);
    }
  }

  for (const req of src.requirements) {
    await prisma.securityRequirement.create({
      data: {
        projectId: copy.id,
        reqId: req.reqId,
        text: req.text,
        category: req.category,
        nistControlId: req.nistControlId,
        isoControls: req.isoControls,
        links: {
          create: req.links.map((l) => ({
            recommendationId: l.recommendationId ? recIdMap.get(l.recommendationId) ?? null : null,
            filePath: l.filePath,
            stageCode: l.stageCode,
            status: l.status,
          })),
        },
      },
    });
  }

  for (const f of src.findings) {
    await prisma.securityFinding.create({
      data: {
        projectId: copy.id,
        tool: f.tool,
        ruleId: f.ruleId,
        severity: f.severity,
        title: f.title,
        description: f.description,
        filePath: f.filePath,
        line: f.line,
        cwe: f.cwe,
        owasp: f.owasp,
        nistTask: f.nistTask,
        isoControls: f.isoControls,
        raw: f.raw ?? undefined,
      },
    });
  }

  console.log(
    JSON.stringify({
      id: copy.id,
      stages: src.projectStages.length,
      recs: recIdMap.size,
      requirements: src.requirements.length,
      findings: src.findings.length,
    }),
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
