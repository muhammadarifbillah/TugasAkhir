import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    // The admin console builds into its own dev directory (see .gitignore).
    ".next-*/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Self-hosted Monaco assets copied by scripts/copy-monaco.mjs:
    "public/monaco/**",
    // Service worker (plain JS, not part of the TS app graph):
    "public/sw.js",
    // Generated Vitest coverage report:
    "coverage/**",
  ]),
]);

export default eslintConfig;
