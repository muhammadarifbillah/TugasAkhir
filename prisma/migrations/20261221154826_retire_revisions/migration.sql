-- Retire the revision feature (data only, no schema change): put projects that were
-- mid-revision back to a completed state and close any revision still in progress.
UPDATE "project_stages" SET "status"='completed', "completionPercentage"=100
 WHERE "projectId" IN (SELECT "id" FROM "projects" WHERE "status"='in_revision');
UPDATE "projects" SET "status"='completed' WHERE "status"='in_revision';
UPDATE "project_revisions" SET "status"='cancelled', "completedAt"=NOW() WHERE "status"='in_progress';
