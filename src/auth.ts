import NextAuth from "next-auth";
import GitHub from "next-auth/providers/github";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/lib/prisma";
import { encryptSecret } from "@/lib/crypto";
import { requestIp, writeAudit } from "@/lib/audit";
import { rateLimitedAny } from "@/lib/rate-limit";
import { isSessionVersionValid } from "@/lib/session-version";
import { withoutStoredTokens } from "@/lib/token-less-adapter";
import type { NextAuthConfig } from "next-auth";

// Legacy dev-account email: changing it orphans the existing dev user's projects.
const DEV_EMAIL = "dev@shieldforge.local";

/** True when real GitHub OAuth credentials are configured in .env. */
export const githubConfigured = Boolean(
  process.env.AUTH_GITHUB_ID && process.env.AUTH_GITHUB_SECRET,
);

/**
 * The dev-credentials provider grants a session WITHOUT checking any credential,
 * so it must never be reachable in production. It is therefore restricted to
 * non-production environments only.
 *
 * `isAuthMisconfigured` reports the resulting dead end: a production deployment
 * with no GitHub OAuth has no usable sign-in provider at all. `src/proxy.ts`
 * turns that into a 503 with an actionable message instead of silently serving
 * an application nobody can log in to.
 */
export const devProviderEnabled = process.env.NODE_ENV !== "production";

export const isAuthMisconfigured =
  process.env.NODE_ENV === "production" && !githubConfigured;

export const authConfig = {
  adapter: withoutStoredTokens(PrismaAdapter(prisma)),
  session: { strategy: "jwt" },
  providers: [
    ...(githubConfigured
      ? [
          GitHub({
            clientId: process.env.AUTH_GITHUB_ID,
            clientSecret: process.env.AUTH_GITHUB_SECRET,
            authorization: {
              params: { scope: "read:user user:email repo workflow" },
            },
            profile(profile) {
              return {
                id: String(profile.id),
                name: profile.name ?? profile.login,
                email: profile.email,
                image: profile.avatar_url,
                username: profile.login,
              };
            },
          }),
        ]
      : []),
    ...(devProviderEnabled
      ? [
          Credentials({
            id: "dev",
            name: "Dev Account",
            credentials: {},
            async authorize() {
              // Local/dev fallback so the app is usable without GitHub OAuth keys.
              let user = await prisma.user.findUnique({ where: { email: DEV_EMAIL } });
              if (!user) {
                user = await prisma.user.create({
                  data: {
                    email: DEV_EMAIL,
                    name: "Dev User",
                    username: "dev",
                    preferredLanguage: "en",
                  },
                });
              }
              await writeAudit(user.id, "LOGIN", { provider: "dev" });
              return {
                id: user.id,
                email: user.email ?? undefined,
                name: user.name ?? undefined,
                image: user.image ?? undefined,
              };
            },
          }),
        ]
      : []),
    // Email/password credentials provider
    Credentials({
      id: "credentials",
      name: "Email & Password",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, request) {
        if (!credentials?.email || !credentials?.password) return null;

        const email = (credentials.email as string).trim().toLowerCase();
        const ip = request ? requestIp(request) : null;
        // Five tries per account and ten per address in five minutes. The buckets
        // are in-memory, so a restart clears them and a second instance would not
        // share them.
        const limited = rateLimitedAny([
          { key: `login:email:${email.toLowerCase()}`, limit: 5, windowMs: 5 * 60_000 },
          { key: `login:ip:${ip ?? "unknown"}`, limit: 10, windowMs: 5 * 60_000 },
        ]);
        if (limited) return null;

        const user = await prisma.user.findUnique({
          where: { email },
        });

        if (!user || !user.passwordHash) {
          await writeAudit(null, "LOGIN_FAILED", { email }, ip);
          return null;
        }

        const valid = await bcrypt.compare(
          credentials.password as string,
          user.passwordHash,
        );
        if (!valid) {
          await writeAudit(null, "LOGIN_FAILED", { email }, ip);
          return null;
        }

        await writeAudit(user.id, "LOGIN", { provider: "credentials" }, ip);
        return {
          id: user.id,
          email: user.email ?? undefined,
          name: user.name ?? undefined,
          image: user.image ?? undefined,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, account, profile }) {
      if (user?.id) token.sub = user.id;
      if (token.sub) {
        // Re-read the row on every call: a deleted account, a demoted admin or a
        // bumped `sessionVersion` invalidates the session immediately instead of
        // waiting out the 30-day JWT.
        const dbUser = await prisma.user.findUnique({
          where: { id: token.sub },
          select: { id: true, githubUsername: true, sessionVersion: true },
        });
        if (!dbUser) return null; // invalidate the session
        // Revoked by UPDATE users SET "sessionVersion" = "sessionVersion" + 1.
        if (!isSessionVersionValid(token.sessionVersion, dbUser.sessionVersion)) return null;
        token.sessionVersion = dbUser.sessionVersion;
        token.githubUsername = dbUser.githubUsername;
      }
      if (account?.provider === "github" && account.access_token) {
        // Persist the GitHub token encrypted at rest (AES-256-GCM).
        // The raw token is never placed inside the client-visible JWT.
        await prisma.user.update({
          where: { id: user.id },
          data: {
            githubAccessTokenEncrypted: encryptSecret(account.access_token),
            githubUsername: (profile as { login?: string })?.login,
            githubAvatarUrl: (profile as { avatar_url?: string })?.avatar_url,
            email: user.email ?? null,
          },
        });
        await writeAudit(user.id ?? null, "LOGIN", { provider: "github" });
      }
      return token;
    },
    async session({ session, token }) {
      if (token.sub) session.user.id = token.sub;
      if (typeof token.githubUsername === "string") {
        session.user.githubUsername = token.githubUsername;
      }
      return session;
    },
  },
  pages: {
    signIn: "/en/login",
  },
} satisfies NextAuthConfig;

export const { handlers, auth, signIn, signOut } = NextAuth(authConfig);
