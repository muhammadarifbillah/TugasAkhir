/**
 * Runs the admin console on its own port, build dir and login URL, so it never
 * shares a session cookie or a `.next` directory with the main app.
 */
import { spawn } from "node:child_process";

const port = process.env.ADMIN_PORT ?? "3001";

const child = spawn("npm", ["run", "dev", "--", "-p", port], {
  stdio: "inherit",
  shell: true,
  env: {
    ...process.env,
    NEXT_DIST_DIR: ".next-admin",
    ADMIN_ONLY: "1",
    NEXTAUTH_URL: `http://localhost:${port}`,
  },
});

child.on("exit", (code) => process.exit(code ?? 0));
