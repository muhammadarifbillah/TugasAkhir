import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { notFound } from "next/navigation";
import localFont from "next/font/local";
import { auth } from "@/auth";
import { Header } from "@/components/header";
import { SCANNER_NAMES } from "@/components/landing/landing-data";
import { MotionProvider } from "@/components/motion-provider";
import { SiteFooter } from "@/components/site-footer";
import { SmoothScroll } from "@/components/smooth-scroll";
import { OfflineBanner } from "@/components/offline-banner";
import { PwaRegister } from "@/components/pwa-register";
import { WorkspaceSurfaceSync } from "@/components/workspace-surface-provider";
import { DROPPED_TRANSITION_SCRIPT } from "@/lib/dropped-transition";
import { getDictionary, isLocale, locales } from "@/lib/i18n";
import { siteUrl } from "@/lib/site-url";
import { adminOnly } from "@/lib/admin";
import { SURFACE_COOKIE, parseWorkspaceSurfacePref } from "@/lib/workspace-surface";
import "../globals.css";

// Self-hosted Inter (UI/body) + GeistMono (code/telemetry)
// so the app does not depend on Google Fonts at build/runtime and works fully offline.
const interSans = localFont({
  src: "../fonts/Inter.woff2",
  variable: "--font-inter",
  weight: "100 900",
  display: "swap",
  fallback: ["ui-sans-serif", "system-ui", "sans-serif"],
});

const geistMono = localFont({
  src: "../fonts/GeistMono.woff2",
  variable: "--font-geist-mono",
  display: "swap",
  fallback: ["ui-monospace", "monospace"],
});

/**
 * This layout is the application's ROOT layout: `src/app/layout.tsx` was
 * removed so that `<html lang>` and `<html dir>` can be derived from the
 * `[lang]` route parameter on the server. Setting them client-side caused a
 * flash of the wrong direction and shipped an incorrect `lang` to assistive
 * technology. `lang` is a "root parameter" here, so any Server Component can
 * read it.
 */
export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

const META: Record<string, { title: string; description: string }> = {
  en: {
    title: "FUSE: AI code ships only with a witness",
    description:
      "An AI website studio with five server-enforced gates. Every gate is mapped to ISO/IEC 27001:2022, with NIST SP 800-218 as a supplement.",
  },
  id: {
    title: "FUSE: Kode AI lolos hanya bila ada saksinya",
    description:
      "Studio website berbasis AI dengan lima tahap yang dijaga server. Setiap tahap dipetakan ke ISO/IEC 27001:2022, dengan NIST SP 800-218 sebagai pelengkap.",
  },
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const meta = META[lang] ?? META.en;
  return {
    ...meta,
    // Without a base, Next emits relative canonical/hreflang links, which
    // search engines (and Lighthouse) reject.
    metadataBase: siteUrl(),
    alternates: {
      canonical: `/${lang}`,
      languages: Object.fromEntries(locales.map((l) => [l, `/${l}`])),
    },
  };
}

interface LangLayoutProps {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}

export default async function RootLayout({ children, params }: LangLayoutProps) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();

  const dict = await getDictionary(lang);
  const cookieStore = await cookies();
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const surfacePref = parseWorkspaceSurfacePref(cookieStore.get(SURFACE_COOKIE)?.value);
  const initialSurface = surfacePref === "dark" ? "dark" : "light";
  // Read once (auth() hits the database) and shared by the header and the footer; the admin instance has no chrome.
  const session = adminOnly ? null : await auth();

  return (
    <html
      lang={lang}
      dir="ltr"
      data-workspace-surface={initialSurface}
      suppressHydrationWarning
      className={`${interSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        {/* A browser never tells what the nonce was, so the two sides differ there. */}
        <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: DROPPED_TRANSITION_SCRIPT }} />
      </head>
      <body className="min-h-full">
        <WorkspaceSurfaceSync initialPref={surfacePref} />
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:border focus:bg-background focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-foreground focus:shadow-lg"
        >
          {dict.a11y.skipToContent}
        </a>
        <PwaRegister />
          <MotionProvider>
            <SmoothScroll />
            {adminOnly ? (
              // The admin instance has no site chrome: the console owns the frame.
              <div className="flex h-svh flex-col overflow-hidden">
                <main id="main" tabIndex={-1} className="relative flex min-h-0 flex-1 flex-col overflow-y-auto focus:outline-none">
                  {children}
                </main>
              </div>
            ) : (
              <div className="flex h-svh flex-col overflow-hidden">
                <OfflineBanner label={dict.app.offline} />
                <Header lang={lang} session={session} />
                {/* relative keeps sr-only text from scrolling the window; #main is the page scroller. */}
                <main id="main" tabIndex={-1} className="relative flex min-h-0 flex-1 flex-col overflow-y-auto focus:outline-none">
                  <div id="main-content" className="flex min-w-0 shrink-0 grow flex-col">
                    {children}
                    <SiteFooter
                      name={dict.app.name}
                      signedIn={Boolean(session?.user)}
                      scanners={SCANNER_NAMES}
                      label={`${dict.app.name}: ${dict.app.tagline} ${dict.app.frameworkNote}`}
                    />
                  </div>
                </main>
              </div>
            )}
          </MotionProvider>
      </body>
    </html>
  );
}
