import { describe, expect, it } from "vitest";
import { filterExportFiles, isSecretPath, sanitizeEnvExample } from "./artifact-paths";
import { stageCommits } from "./stage-commits";

describe("stage commits (replayed into Git history)", () => {
  it("carry the cleaned env template and never a real env file", () => {
    const [commit] = stageCommits([
      {
        stageCode: "development",
        orderIndex: 2,
        createdAt: new Date(),
        codeArtifacts: { ".env.example": "SESSION_SECRET=change-me\nPORT=3000", ".env": "SESSION_SECRET=real", "a.js": "x" },
      },
    ]);
    expect(commit.files[".env.example"]).toBe("SESSION_SECRET=\nPORT=3000");
    expect(commit.files[".env"]).toBeUndefined();
  });
});

describe("isSecretPath", () => {
  it.each([
    ".env",
    ".env.local",
    "config/.env.production",
    "id_rsa",
    "keys/id_ed25519",
    "server.pem",
    "cert.key",
    ".npmrc",
    ".ENV",
    "ID_RSA",
    "server.PEM",
  ])("flags %s", (path) => {
    expect(isSecretPath(path)).toBe(true);
  });

  it.each([
    ".env.example",
    ".env.sample",
    ".env.template",
    ".ENV.EXAMPLE",
    "src/env.ts",
    "docs/README.md",
  ])(
    "allows %s",
    (path) => {
      expect(isSecretPath(path)).toBe(false);
    },
  );
});

describe("filterExportFiles", () => {
  it("buildProjectFiles drops secret files", () => {
    const { files, secretsDropped } = filterExportFiles({
      ".env": "A=1",
      ".env.example": "A=",
      "index.ts": "x",
    });
    expect(files).toEqual({ ".env.example": "A=", "index.ts": "x" });
    expect(secretsDropped).toEqual([".env"]);
  });

  it("cleans every env template, also nested ones, and drops real env files", () => {
    const raw = "API_KEY=abc123\nPORT=3000\n";
    const { files, secretsDropped } = filterExportFiles({
      ".env.example": raw,
      ".env.sample": raw,
      ".env.local.example": raw,
      "apps/web/.env.template": raw,
      ".env.local": "API_KEY=real",
      "index.ts": "API_KEY=abc123",
    });
    for (const path of [".env.example", ".env.sample", ".env.local.example", "apps/web/.env.template"]) {
      expect(files[path], path).toBe("API_KEY=\nPORT=3000\n");
    }
    expect(files["index.ts"]).toBe("API_KEY=abc123");
    expect(secretsDropped).toEqual([".env.local"]);
  });
});

describe("sanitizeEnvExample", () => {
  const emptied: [string, string][] = [
    ["JWT_SECRET=change-me", "JWT_SECRET="],
    ["API_KEY=abc123", "API_KEY="],
    ["STRIPE_SK=xyz", "STRIPE_SK="],
    ["GITHUB_PAT=abc", "GITHUB_PAT="],
    ["PASSWORD_SALT=abc", "PASSWORD_SALT="],
    ["WEBHOOK_HMAC=abc", "WEBHOOK_HMAC="],
    ["SMTP_PASS=p", "SMTP_PASS="],
    ["AWS_CREDENTIALS=c", "AWS_CREDENTIALS="],
    ["PRIVATE_PEM=x", "PRIVATE_PEM="],
    ["SENTRY_DSN=https://abc123@o1.ingest.sentry.io/1", "SENTRY_DSN="],
    ["DATABASE_URL=postgres://user:pw@localhost/db", "DATABASE_URL="],
    ["REDIS_URL=redis://:pw@host:6379", "REDIS_URL="],
    ["MIRROR=https://deploy@git.example.com/repo.git", "MIRROR="],
    ["CALLBACK=https://api.example.com/cb?token=abc", "CALLBACK="],
    ["DOWNLOAD=https://cdn.example.com/f?x=1&sig=zzz", "DOWNLOAD="],
    ["LEGACY=https://x.example.com/?password=p", "LEGACY="],
    ["MAPS=https://maps.example.com/js?key=AIzaSyX", "MAPS="],
    ["S3=https://s3.example.com/?secret=s", "S3="],
    ["ALERTS=https://hooks.slack.com/services/T0/B0/XX", "ALERTS="],
    ["CHAT=https://discord.com/api/webhooks/1/abc", "CHAT="],
    ["STRIPE=sk_live_123", "STRIPE="],
    ["OPENAI=sk-abc123", "OPENAI="],
    ["GH=ghp_abc", "GH="],
    ["GH2=github_pat_abc", "GH2="],
    ["AWS_ID=AKIAABCDEFGHIJKLMNOP", "AWS_ID="],
    ["SLACK_BOT=xoxb-1-2", "SLACK_BOT="],
    ["GOOGLE=AIzaSyX", "GOOGLE="],
    ["NEXT_PUBLIC_LEAK=sk_live_123", "NEXT_PUBLIC_LEAK="],
    ["# API_TOKEN=abc", "# API_TOKEN="],
    ['export GITHUB_TOKEN="ghp_x"', "export GITHUB_TOKEN="],
    // A name ending in a secret word is emptied even for numbers, booleans and plain URLs.
    ["DB_PASSWORD=12345678", "DB_PASSWORD="],
    ["PASSWORD=123456", "PASSWORD="],
    ["FEATURE_TOKEN=true", "FEATURE_TOKEN="],
    ["TELEGRAM_BOT_TOKEN=https://api.telegram.org/bot123:ABC/", "TELEGRAM_BOT_TOKEN="],
    ["CALLBACK_SECRET=https://example.com/hook", "CALLBACK_SECRET="],
    ["CERT=-----BEGIN RSA PRIVATE KEY-----", "CERT="],
    ['GCP_JSON={"type":"service_account","private_key":"x"}', "GCP_JSON="],
  ];
  it.each(emptied)("empties %s", (line, out) => {
    expect(sanitizeEnvExample(line)).toBe(out);
  });

  const kept = [
    "PORT=3000",
    "TOKEN_TTL=3600",
    "PASSWORD_MIN_LENGTH=12",
    "PUBLIC_KEY_URL=https://keys.example.com",
    "SECRET_ROTATION_DAYS=30",
    "AUTH_SECRET_ENABLED=true",
    "COOKIE_SECURE=false",
    "KEYCLOAK_URL=https://kc.example.com",
    "BYPASS_CACHE=yes",
    "NEXT_PUBLIC_STRIPE_KEY=pk_test_123",
    "PUBLIC_API_KEY=abc",
    "SECRET_DOCS=https://example.com/docs",
    "REDIS_URL=redis://localhost:6379",
    "ADMIN_EMAIL=admin@example.com",
    "API_KEY=",
    "# Copy to .env and fill in the values",
  ];
  it.each(kept)("keeps %s", (line) => {
    expect(sanitizeEnvExample(line)).toBe(line);
  });

  it("drops every continuation line of an emptied multi-line value, keeps other multi-line values", () => {
    const input = 'PRIVATE_KEY="-----BEGIN KEY-----\nMIIabc\n-----END KEY-----"\nPORT=3000\nGREETING="hello\nworld"';
    expect(sanitizeEnvExample(input)).toBe('PRIVATE_KEY=\nPORT=3000\nGREETING="hello\nworld"');
  });

  it("an unclosed quote empties only its own line; later variables stay", () => {
    expect(sanitizeEnvExample('API_KEY="abc\nPORT=3000\nNAME=x')).toBe("API_KEY=\nPORT=3000\nNAME=x");
    expect(sanitizeEnvExample('GREETING="hi\nPORT=3000')).toBe('GREETING="hi\nPORT=3000');
  });

  it("removes credentials from URLs in comments", () => {
    expect(sanitizeEnvExample("# e.g. postgres://admin:hunter2@db/app")).toBe("# e.g. postgres://db/app");
  });
});
