import type { ReactNode } from "react";
import {
  BellRing,
  Bookmark,
  BookOpen,
  Briefcase,
  CalendarDays,
  Captions,
  Check,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  CircleHelp,
  Columns2,
  Download,
  FileText,
  FileUser,
  GraduationCap,
  Headphones,
  HeartHandshake,
  Inbox,
  Keyboard,
  Languages,
  LifeBuoy,
  ListFilter,
  Mail,
  Megaphone,
  MessageCircle,
  MessageCircleQuestion,
  Monitor,
  PartyPopper,
  Play,
  Plus,
  RotateCw,
  Search,
  Send,
  ShoppingCart,
  Smartphone,
  Smile,
  Speech,
  Tablet,
  Trash2,
  TriangleAlert,
  Undo2,
  UserPlus,
  UserX,
  UsersRound,
  Wifi,
  WifiLow,
  WifiOff,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { CONTENT_LANGUAGES, type Flow, type Help, type PrimaryGoal, type Tone } from "@/lib/ux-prefs";
import { Picture } from "./page-pattern";
import { ACCENT_LINE, BOX, INK_LINE, Line, SiteStage, Stage, Tile, icon, pick, siteLook, type Drawings } from "./option-preview-parts";

const GOAL_ICONS: Record<PrimaryGoal, LucideIcon> = {
  buy: ShoppingCart,
  signup: UserPlus,
  book: CalendarDays,
  contact: MessageCircle,
  read: BookOpen,
  donate: HeartHandshake,
  apply: FileUser,
  learn: GraduationCap,
  join: UsersRound,
  subscribe: BellRing,
  download: Download,
  compare: Columns2,
  support: LifeBuoy,
};
const TONES: Record<Tone, { icon: LucideIcon; bubble: string }> = {
  formal: { icon: Briefcase, bubble: "rounded-none font-serif" },
  professional: { icon: Speech, bubble: "rounded-sm font-medium" },
  playful: { icon: Zap, bubble: "rotate-3 rounded-3xl rounded-bl-none font-bold" },
  persuasive: { icon: Megaphone, bubble: "rounded-xl rounded-bl-none font-semibold" },
  friendly: { icon: Smile, bubble: "rounded-xl rounded-bl-none" },
  casual: { icon: PartyPopper, bubble: "-rotate-3 rounded-2xl rounded-bl-none font-bold" },
};
const GREETINGS: Record<string, string> = { en: "Hello", id: "Halo", ms: "Helo", ar: "مرحبا", zh: "你好", ja: "こんにちは" };

/** A form field. */
const FIELD = cn(BOX, "flex h-4 items-center px-1.5");

const FLOWS: Record<Flow, ReactNode> = {
  guestCheckout: (
    <Stage className="gap-1.5">
      <Tile icon={ShoppingCart} />
      <Line className="w-3" />
      <Tile icon={UserX} className="size-6 border-dashed opacity-60" />
      <Line className="w-3" />
      <Tile icon={Check} on />
    </Stage>
  ),
  multiStepForms: (
    <Stage className="gap-0">
      {["bg-[var(--pv-accent)]", "bg-[var(--pv-accent)]", ""].map((fill, i) => (
        <span key={i} className="flex items-center">
          {i > 0 && <Line className={cn("w-6 rounded-none", fill && ACCENT_LINE)} />}
          <span className={cn("flex size-7 items-center justify-center rounded-full border-2 border-[var(--pv-accent)] text-[var(--pv-on-accent)]", fill)}>
            {i === 0 && <Check className="size-4" />}
          </span>
        </span>
      ))}
    </Stage>
  ),
  saveProgress: (
    <Stage>
      <Bookmark className="size-7 shrink-0 fill-[var(--pv-accent)] text-[var(--pv-accent)]" />
      <span className={cn(BOX, "block h-3 max-w-32 flex-1 overflow-hidden rounded-full")}>
        <span className="block h-full w-3/5 bg-[var(--pv-accent)]" />
      </span>
    </Stage>
  ),
  quickReorder: (
    <Stage>
      <Tile icon={ShoppingCart} className="size-9" />
      <RotateCw className="size-8 text-[var(--pv-accent)]" />
    </Stage>
  ),
  searchFilter: (
    <Stage className="flex-col gap-1.5 px-6">
      <span className={cn(FIELD, "w-full gap-1.5 rounded-full")}>
        <Search className="size-3 text-[var(--pv-accent)]" />
        <Line className="w-1/2" />
        <ListFilter className="ml-auto size-3" />
      </span>
      <span className="flex w-full gap-1">
        {[ACCENT_LINE, "", ""].map((on, i) => (
          <Line key={i} className={cn("h-3 flex-1", on)} />
        ))}
      </span>
    </Stage>
  ),
  confirmRisky: (
    <Stage className="gap-2">
      <Trash2 className="size-7" />
      <span className={cn(BOX, "flex flex-col items-center gap-1 p-1.5")}>
        <TriangleAlert className="size-4 text-warning" />
        <span className="flex gap-1">
          <Line className="h-2.5 w-7 rounded" />
          <Line className={cn("h-2.5 w-7 rounded", ACCENT_LINE)} />
        </span>
      </span>
    </Stage>
  ),
  undo: (
    <Stage>
      <span className={cn(BOX, "flex w-32 items-center gap-2 p-2")}>
        <Line className={cn("flex-1", INK_LINE)} />
        <Undo2 className="size-5 text-[var(--pv-accent)]" />
      </span>
    </Stage>
  ),
  inlineValidation: (
    <Stage className="flex-col items-stretch gap-1.5 px-6">
      <span className={cn(FIELD, "justify-between border-success")}>
        <Line className={cn("w-1/2", INK_LINE)} />
        <CircleCheck className="size-3 text-success" />
      </span>
      <span className={cn(FIELD, "justify-between border-destructive")}>
        <Line className={cn("w-1/4", INK_LINE)} />
        <CircleAlert className="size-3 text-destructive" />
      </span>
      <Line className="w-2/5 bg-destructive opacity-100" />
    </Stage>
  ),
};

const HELPS: Record<Help, ReactNode> = {
  faq: (
    <Stage className="flex-col items-stretch gap-1 px-6">
      {[ChevronDown, ChevronRight, ChevronRight].map((Arrow, i) => (
        <span key={i} className={cn(BOX, "flex flex-wrap items-center gap-x-1.5 gap-y-1 px-1.5 py-0.5")}>
          <CircleHelp className="size-3 text-[var(--pv-accent)]" />
          <Line className={cn("flex-1", INK_LINE)} />
          <Arrow className="size-3" />
          {i === 0 && <Line className="w-4/5" />}
        </span>
      ))}
    </Stage>
  ),
  helpCenter: (
    <Stage className="flex-col gap-2">
      <span className={cn(FIELD, "w-4/5 gap-1.5 rounded-full")}>
        <Search className="size-3 text-[var(--pv-accent)]" />
        <Line className="w-1/2" />
      </span>
      <span className="flex gap-1.5">
        <Tile icon={BookOpen} className="size-7" />
        <Tile icon={FileText} className="size-7" />
        <Tile icon={GraduationCap} className="size-7" />
      </span>
    </Stage>
  ),
  contactForm: (
    <Stage>
      <Mail className="size-7 shrink-0 text-[var(--pv-accent)]" />
      <span className="flex w-1/2 flex-col gap-1">
        <span className={cn(FIELD, "h-3")} />
        <span className={cn(FIELD, "h-6")} />
        <span className="flex h-4 w-8 items-center justify-center self-end rounded bg-[var(--pv-accent)] text-[var(--pv-on-accent)]">
          <Send className="size-2.5" />
        </span>
      </span>
    </Stage>
  ),
  liveChat: (
    <Stage className="flex-col items-stretch gap-1.5 px-8">
      <Line className="h-4 w-3/5 rounded-xl" />
      <Line className={cn("h-4 w-3/5 self-end rounded-xl", ACCENT_LINE)} />
    </Stage>
  ),
  tooltips: (
    <Stage>
      <MessageCircleQuestion className="size-6 text-[var(--pv-accent)]" />
      <span className="flex w-20 flex-col gap-1 rounded bg-[var(--pv-ink)] p-1.5">
        <Line className="bg-[var(--pv-surface)] opacity-100" />
        <Line className="w-2/3 bg-[var(--pv-surface)] opacity-100" />
      </span>
    </Stage>
  ),
  videoGuide: (
    <Stage>
      <span className={cn(BOX, "flex h-12 w-24 items-center justify-center")}>
        <Play className="size-6 fill-[var(--pv-accent)] text-[var(--pv-accent)]" />
      </span>
    </Stage>
  ),
  onboardingTour: (
    <Stage className="gap-1.5">
      <span className="block size-7 rounded-md bg-[var(--pv-accent)] ring-2 ring-[var(--pv-accent)] ring-offset-2 ring-offset-[var(--pv-surface)]" />
      <span className="ml-1 block size-2 rotate-45 border-b border-l border-[var(--pv-muted)]" />
      <span className={cn(BOX, "-ml-3 flex w-24 flex-col gap-1.5 p-1.5")}>
        <Line className={INK_LINE} />
        <Line className="w-3/4" />
        <span className="flex gap-1">
          {[ACCENT_LINE, "", ""].map((on, i) => (
            <Line key={i} className={cn("size-1.5", on)} />
          ))}
        </span>
      </span>
    </Stage>
  ),
  emptyStateGuides: (
    <Stage>
      <span className="flex h-full w-3/5 flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed border-[var(--pv-muted)]">
        <Inbox className="size-5" />
        <Line className="w-1/2" />
        <span className="flex h-3.5 w-8 items-center justify-center rounded bg-[var(--pv-accent)] text-[var(--pv-on-accent)]">
          <Plus className="size-2.5" />
        </span>
      </span>
    </Stage>
  ),
};

/** Nothing is known about the option: a plain page. */
const PLAIN = (
  <Stage className="flex-col items-stretch px-6">
    <Line className={INK_LINE} />
    <Line className="w-2/3" />
  </Stage>
);

export const UX_DRAWINGS: Drawings<
  "primaryGoal" | "devicePriority" | "accessibilityLevel" | "accessibilityExtras" | "contentLanguages" | "tone" | "flows" | "help" | "connection"
> = {
  primaryGoal: ({ value, context }) => (
    <SiteStage look={siteLook(context)} className="gap-4 px-4">
      <Tile icon={icon(GOAL_ICONS, value)} className="size-12" />
      <span className="flex flex-1 flex-col gap-1.5">
        <Line className={cn("h-1.5 w-4/5", INK_LINE)} />
        <Line className="w-3/5" />
        <span className="flex h-5 w-16 items-center justify-center gap-1 rounded bg-[var(--pv-accent)] text-[var(--pv-on-accent)]">
          <Line className="w-6 bg-current opacity-100" />
          <ChevronRight className="size-3" />
        </span>
      </span>
    </SiteStage>
  ),

  devicePriority: ({ value, context }) => {
    const [big, small, even] = ["size-14 text-[var(--pv-accent)]", "size-7", "size-11 text-[var(--pv-accent)]"];
    // A screen outside the chosen platforms is only an outline.
    const absent = (target: "web" | "mobile") => !context.targets.includes(target) && "[stroke-dasharray:3_2] opacity-60";
    const phone = <Smartphone key="phone" strokeWidth={1.5} className={cn(value === "mobileFirst" ? big : value === "desktopFirst" ? small : even, absent("mobile"))} />;
    const screen = <Monitor key="screen" strokeWidth={1.5} className={cn(value === "desktopFirst" ? big : value === "mobileFirst" || value === "tabletFirst" ? small : even, absent("web"))} />;
    if (value === "tabletFirst")
      return (
        <Stage className="items-end">
          {screen}
          <Tablet strokeWidth={1.5} className="size-14 text-[var(--pv-accent)]" />
        </Stage>
      );
    return <Stage className="items-end">{value === "mobileFirst" ? [phone, screen] : [screen, phone]}</Stage>;
  },

  accessibilityLevel: ({ value, context }) => {
    const strict = value === "AAA";
    return (
      <SiteStage look={siteLook(context)}>
        <span
          className={cn(
            "flex h-12 w-16 items-center justify-center rounded-md text-2xl leading-none",
            strict ? "bg-[var(--pv-ink)] font-bold text-[var(--pv-surface)]" : cn(BOX, "text-[var(--pv-muted)]"),
          )}
        >
          Aa
        </span>
        <span className="flex gap-1 text-[var(--pv-accent)]">
          {Array.from({ length: strict ? 3 : 2 }, (_, i) => (
            <CircleCheck key={i} className="size-5" />
          ))}
        </span>
      </SiteStage>
    );
  },

  accessibilityExtras: ({ value, context }) => (
    <SiteStage look={siteLook(context)}>
      {value === "textResize" && (
        <span className="flex items-baseline gap-2 font-semibold leading-none">
          <span className="text-sm">A</span>
          <span className="text-3xl">A</span>
          <span className="text-5xl text-[var(--pv-accent)]">A</span>
        </span>
      )}
      {value === "screenReader" && (
        <>
          <Headphones className="size-9 text-[var(--pv-accent)]" />
          <span className="flex h-8 items-center gap-1">
            {["h-3", "h-7", "h-5", "h-8", "h-4"].map((height, i) => (
              <Line key={i} className={cn("w-1.5", height, INK_LINE)} />
            ))}
          </span>
        </>
      )}
      {value === "captions" && <Captions strokeWidth={1.5} className="size-14 text-[var(--pv-accent)]" />}
      {value === "dyslexia" && <span className="text-3xl font-bold leading-none tracking-[0.25em]">b d</span>}
      {value === "reducedMotion" && (
        <span className="flex items-center gap-2">
          <span className="block size-8 rounded-md bg-[var(--pv-accent)]" />
          <span className="relative block h-0.5 w-14 bg-[var(--pv-muted)]">
            <span className="absolute left-1/2 top-1/2 block h-8 w-0.5 -translate-y-1/2 rotate-45 bg-destructive" />
          </span>
        </span>
      )}
      {value === "highContrast" && (
        <span className="flex h-12 overflow-hidden rounded-md border-2 border-[var(--pv-ink)] text-2xl font-bold leading-none">
          <span className="flex w-14 items-center justify-center bg-[var(--pv-surface)] text-[var(--pv-ink)]">Aa</span>
          <span className="flex w-14 items-center justify-center bg-[var(--pv-ink)] text-[var(--pv-surface)]">Aa</span>
        </span>
      )}
      {value === "keyboardFirst" && (
        <>
          <Keyboard className="size-9 text-[var(--pv-accent)]" />
          {["", "ring-2 ring-[var(--pv-accent)] ring-offset-2 ring-offset-[var(--pv-surface)]", ""].map((focus, i) => (
            <span key={i} className={cn(BOX, "block h-5 w-8", focus)} />
          ))}
        </>
      )}
    </SiteStage>
  ),

  contentLanguages: ({ value, context }) => (
    <SiteStage look={siteLook(context)} className="gap-4">
      <Languages className="size-7 shrink-0 text-[var(--pv-accent)]" />
      <span className="flex flex-col gap-1.5">
        <span className="text-lg font-semibold leading-none">{pick<string>(GREETINGS, value, "…")}</span>
        <span className="flex gap-1 text-[10px] font-semibold leading-none">
          {[...new Set([...CONTENT_LANGUAGES.filter((code) => code === value), ...CONTENT_LANGUAGES.slice(0, 2)])].map((code) => (
            <span key={code} className={cn("rounded px-1.5 py-1", code === value ? "bg-[var(--pv-accent)] text-[var(--pv-on-accent)]" : cn(BOX, "text-[var(--pv-muted)]"))}>
              {code.toUpperCase()}
            </span>
          ))}
        </span>
      </span>
    </SiteStage>
  ),

  tone: ({ value, context, dict }) => {
    const { icon: Icon, bubble } = pick(TONES, value, { icon: CircleHelp, bubble: "" });
    const { example } = pick<{ example: string }>(dict.wizard.ux.tone.items, value, { example: "…" });
    return (
      <SiteStage look={siteLook(context)} className="px-4">
        <Icon className="size-7 shrink-0 text-[var(--pv-accent)]" />
        <span className={cn(BOX, "px-3 py-2 text-[11px] leading-snug", bubble)}>{example}</span>
      </SiteStage>
    );
  },

  flows: ({ value }) => pick<ReactNode>(FLOWS, value, PLAIN),
  help: ({ value }) => pick<ReactNode>(HELPS, value, PLAIN),

  connection: ({ value, context }) => {
    const slow = value !== "fast";
    const { palette } = siteLook(context);
    return (
      <Stage>
        {value === "intermittent" ? <WifiOff className="size-9 text-warning" /> : slow ? <WifiLow className="size-9" /> : <Wifi className="size-9 text-[var(--pv-accent)]" />}
        <span className={cn(BOX, "flex h-full w-24 flex-col gap-1 p-1.5")}>
          {!slow && (
            <span className="relative block min-h-0 flex-1 overflow-hidden rounded-sm">
              <Picture imagery="photo" paint={palette} />
            </span>
          )}
          <Line className={INK_LINE} />
          <Line className="w-3/4" />
          {slow && <><Line /><Line className="w-1/2" /></>}
        </span>
      </Stage>
    );
  },
};
