-- AlterTable
ALTER TABLE "projects" ADD COLUMN     "githubRepo" TEXT;

-- Backfill from the latest pushed repo per project
UPDATE "projects" p SET "githubRepo" = (SELECT d."githubRepoUrl" FROM "deliverables" d WHERE d."projectId" = p.id AND d."githubRepoUrl" IS NOT NULL ORDER BY d."createdAt" DESC LIMIT 1);
