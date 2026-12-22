import { auth } from "@/auth";
import { ownedName } from "@/lib/page-title";
import { prisma } from "@/lib/prisma";

/** The project name for the signed-in owner's tab title, or null for anyone else. */
export async function ownedProjectName(projectId: string): Promise<string | null> {
  const [session, project] = await Promise.all([
    auth(),
    prisma.project.findUnique({ where: { id: projectId }, select: { name: true, userId: true } }),
  ]);
  return ownedName(project, session?.user?.id);
}
