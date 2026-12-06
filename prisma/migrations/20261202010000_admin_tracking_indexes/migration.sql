-- Indexes for the admin tracking lists: project recency, finding severity
-- timeline and audit filtering by action.

CREATE INDEX "projects_updatedAt_idx" ON "projects"("updatedAt");

CREATE INDEX "security_findings_severity_createdAt_idx" ON "security_findings"("severity", "createdAt");

CREATE INDEX "audit_logs_action_createdAt_idx" ON "audit_logs"("action", "createdAt");
