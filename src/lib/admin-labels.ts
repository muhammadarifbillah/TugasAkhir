import type { Dictionary } from "@/lib/i18n";

/**
 * Maps stored enum values to dictionary labels. Unknown values fall back to the
 * raw string, so a new enum member shows up as `SOMETHING_NEW` instead of
 * rendering nothing.
 */

export const AUDIT_ACTIONS = [
  "LOGIN",
  "LOGOUT",
  "REGISTER",
  "ADD_API_KEY",
  "REMOVE_API_KEY",
  "TEST_CONNECTION",
  "CREATE_PROJECT",
  "UPDATE_PROJECT",
  "START_STAGE",
  "COMPLETE_STAGE",
  "START_REVISION",
  "PUSH_GITHUB",
  "GENERATE_DELIVERABLE",
  "ADD_MODEL",
  "UPDATE_MODEL",
  "REMOVE_MODEL",
  "SET_DEFAULT_MODEL",
  "RUN_APP",
  "STOP_APP",
  "RUN_SCAN",
  "UPDATE_ROLE",
  "LOGIN_FAILED",
  "VIEW_ADMIN",
  "EXPORT_DATA",
  "REOPEN_STAGE",
] as const;

const ACTION_KEYS: Record<string, string> = {
  LOGIN: "login",
  LOGOUT: "logout",
  REGISTER: "register",
  ADD_API_KEY: "addApiKey",
  REMOVE_API_KEY: "removeApiKey",
  TEST_CONNECTION: "testConnection",
  CREATE_PROJECT: "createProject",
  UPDATE_PROJECT: "updateProject",
  START_STAGE: "startStage",
  COMPLETE_STAGE: "completeStage",
  START_REVISION: "startRevision",
  PUSH_GITHUB: "pushGithub",
  GENERATE_DELIVERABLE: "generateDeliverable",
  ADD_MODEL: "addModel",
  UPDATE_MODEL: "updateModel",
  REMOVE_MODEL: "removeModel",
  SET_DEFAULT_MODEL: "setDefaultModel",
  RUN_APP: "runApp",
  STOP_APP: "stopApp",
  RUN_SCAN: "runScan",
  UPDATE_ROLE: "updateRole",
  LOGIN_FAILED: "loginFailed",
  VIEW_ADMIN: "viewAdmin",
  EXPORT_DATA: "exportData",
  REOPEN_STAGE: "reopenStage",
};

export function auditActionKey(action: string): string {
  return ACTION_KEYS[action] ?? "unknown";
}

export function auditActionLabel(action: string, dict: Dictionary): string {
  const labels = dict.admin.actions as Record<string, string>;
  return labels[auditActionKey(action)] ?? action;
}

/** Colour families for the audit action pills. */
export function auditActionVariant(
  action: string,
): "muted" | "info" | "success" | "warning" | "danger" {
  if (action === "LOGIN" || action === "REGISTER") return "success";
  if (action === "UPDATE_ROLE" || action === "LOGIN_FAILED" || action.startsWith("REMOVE_")) return "danger";
  if (action === "EXPORT_DATA") return "warning";
  if (action === "VIEW_ADMIN") return "info";
  if (action.startsWith("RUN_") || action.startsWith("START_")) return "info";
  if (action.startsWith("STOP_") || action === "LOGOUT" || action === "PUSH_GITHUB") return "warning";
  return "muted";
}

export function severityLabel(severity: string, dict: Dictionary): string {
  const labels: Record<string, string> = {
    low: dict.admin.severityLow,
    medium: dict.admin.severityMedium,
    high: dict.admin.severityHigh,
    critical: dict.admin.severityCritical,
  };
  return labels[severity] ?? severity;
}

export function roleVariant(role: string): "default" | "secondary" {
  return role === "admin" ? "default" : "secondary";
}

export function roleLabel(role: string, dict: Dictionary): string {
  if (role === "admin") return dict.admin.roleAdmin;
  if (role === "developer") return dict.admin.roleDeveloper;
  return role;
}
