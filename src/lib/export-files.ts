import { prisma } from "@/lib/prisma";
import { countHandoverDeliverables } from "@/lib/deliverables";
import { buildExportFiles } from "@/lib/docs";

/**
 * Loads a project (ownership-checked) with everything the generated documents read,
 * or null when it does not exist or belongs to someone else.
 */
export async function loadExportProject(projectId: string, userId: string) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      projectStages: {
        include: { stage: true, recommendations: { include: { nistControl: true } } },
      },
      requirements: {
        orderBy: { reqId: "asc" },
        include: {
          nistControl: true,
          links: {
            include: { recommendation: { include: { nistControl: true } } },
          },
        },
      },
    },
  });
  if (!project || project.userId !== userId) return null;

  const [handoverDeliverables, nistControls] = await Promise.all([
    countHandoverDeliverables(projectId),
    // The whole SSDF catalogue (42 rows): the report also names tasks a stage lists but no sub-step checks.
    prisma.nistSsdfControl.findMany({ select: { taskCode: true, title: true, iso27001Mapping: true } }),
  ]);
  return { ...project, handoverDeliverables, nistControls };
}

/**
 * Loads a project (ownership-checked) and assembles the full exportable file set:
 * generated source + README + Manual Book + ISO compliance report + DevSecOps pipeline.
 */
export async function buildProjectFiles(projectId: string, userId: string) {
  const project = await loadExportProject(projectId, userId);
  if (!project) {
    throw new Error("Project not found or forbidden.");
  }

  // Defense in depth: rows written before path validation existed may still hold
  // traversing names, so unsafe paths and secret files never reach a ZIP or a git tree.
  const { files, rejected, secretsDropped } = buildExportFiles(project);
  if (rejected.length > 0) {
    console.warn(
      `[export] Skipped ${rejected.length} unsafe artifact path(s): ${rejected.join(", ")}`,
    );
  }
  if (secretsDropped.length > 0) {
    console.warn(
      `[export] Dropped ${secretsDropped.length} secret file(s): ${secretsDropped.join(", ")}`,
    );
  }

  return { project, files, secretsDropped };
}
