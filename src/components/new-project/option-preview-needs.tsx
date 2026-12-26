import {
  Accessibility,
  AppWindow,
  Bell,
  Bot,
  ChartColumn,
  ClipboardList,
  Code,
  CreditCard,
  Crown,
  Database,
  Eye,
  FileUser,
  Flag,
  Gavel,
  GraduationCap,
  HandHeart,
  HardDrive,
  Hourglass,
  Image,
  Languages,
  Layers,
  LogIn,
  Mail,
  MapPin,
  MessageCircle,
  MonitorDown,
  Moon,
  PenLine,
  Puzzle,
  Search,
  Share2,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Stethoscope,
  Store,
  TextQuote,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import type { IntegrationId, RoleId } from "@/lib/project-needs";
import type { CategoryId } from "@/lib/site-categories";
import { COMMON_FEATURES, SITE_FEATURES } from "@/lib/site-features";
import { stackPresetById } from "@/lib/stack-presets";
import { cn } from "@/lib/utils";
import { ACCENT_LINE, BOX, INK_LINE, Line, Stage, Tile, icon, pick, type Drawings } from "./option-preview-parts";
import { DATA_ICONS } from "./option-preview-security";

const ROLE_ICONS: Record<RoleId, LucideIcon> = {
  guest: Eye,
  member: UserRound,
  customer: ShoppingBag,
  seller: Store,
  staff: ClipboardList,
  admin: Crown,
  editor: PenLine,
  doctor: Stethoscope,
  teacher: GraduationCap,
  applicant: FileUser,
  volunteer: HandHeart,
  moderator: Gavel,
};
const INTEGRATION_ICONS: Record<IntegrationId, LucideIcon> = {
  payment: CreditCard,
  email: Mail,
  whatsapp: MessageCircle,
  maps: MapPin,
  storage: HardDrive,
  analytics: ChartColumn,
};
/** The features every site type shares; the others are told by the data they handle. */
const COMMON_FEATURE_ICONS: Record<string, LucideIcon> = {
  "common.signIn": LogIn,
  "common.darkMode": Moon,
  "common.multilingual": Languages,
  "common.pwa": MonitorDown,
  "common.notifications": Bell,
  "common.whatsapp": INTEGRATION_ICONS.whatsapp,
  "common.map": INTEGRATION_ICONS.maps,
  "common.qrisPayment": INTEGRATION_ICONS.payment,
  "common.privacyAnalytics": INTEGRATION_ICONS.analytics,
  "common.accessibility": Accessibility,
  "common.seoSharing": Share2,
  "common.contactForm": INTEGRATION_ICONS.email,
  "common.aiChatbot": Bot,
  "common.aiSemanticSearch": Search,
  "common.aiTranslation": Languages,
  "common.aiAltText": Image,
  "common.aiSummary": TextQuote,
  "common.aiModeration": Gavel,
};
const LAYER_ICONS = [Code, Layers, Database];

/** Language, framework and database on top of each other; a missing name is a line. */
function StackLayers({ names = [], open }: { names?: string[]; open?: boolean }) {
  return (
    <span className="flex w-36 min-w-0 flex-col gap-0.5">
      {LAYER_ICONS.map((Icon, i) => (
        <span key={i} data-stack-layer="" className={cn(BOX, "flex h-4 items-center gap-1.5 rounded px-1.5", open && "border-dashed bg-transparent")}>
          <Icon className="size-3 shrink-0 text-[var(--pv-accent)]" />
          {names[i] ? <span className="truncate text-[10px] font-medium leading-[14px]">{names[i]}</span> : <Line className={cn("w-1/2", !open && INK_LINE)} />}
        </span>
      ))}
    </span>
  );
}

/** A month: five weeks of seven days, the first `weeks` of them planned. */
function Month({ weeks, className }: { weeks: number; className?: string }) {
  return (
    <span className={cn(BOX, "block overflow-hidden rounded", className)}>
      <span className="block h-1.5 bg-[var(--pv-accent)]" />
      <span className="grid grid-cols-7 gap-px p-1">
        {Array.from({ length: 35 }, (_, day) => (
          <span key={day} className={cn("block aspect-square rounded-[1px]", day < weeks * 7 ? "bg-[var(--pv-accent)]" : "bg-[var(--pv-muted)] opacity-25")} />
        ))}
      </span>
    </span>
  );
}

/** A feature by its icon, or that of the data it handles; one that uses AI has a sparkle. */
function FeatureTile({ id, category, on, className }: { id: string; category: CategoryId | null; on?: boolean; className?: string }) {
  const feature = [...COMMON_FEATURES, ...(category ? SITE_FEATURES[category] : [])].find((f) => f.id === id);
  return (
    <span className="relative">
      <Tile icon={icon(COMMON_FEATURE_ICONS, id, icon(DATA_ICONS, feature?.data[0] ?? "", Puzzle))} on={on} className={cn("size-11", className)} />
      {feature?.ai && <Sparkles className="absolute -right-5 -top-1 size-4 text-[var(--pv-accent)]" />}
    </span>
  );
}

export const NEEDS_DRAWINGS: Drawings<"roles" | "integrations" | "stackMode" | "stackPreset" | "features" | "laterFeatures" | "scaleUsers" | "scaleRelease"> = {
  roles: ({ value }) => (
    <Stage>
      <Tile icon={icon(ROLE_ICONS, value, UserRound)} on className="size-11 rounded-full" />
      <span className="flex w-20 flex-col gap-1.5">
        <Line className={cn("h-1.5", INK_LINE)} />
        <Line className="w-3/4" />
        <Line className="w-1/2" />
      </span>
    </Stage>
  ),

  integrations: ({ value }) => (
    <Stage className="gap-0">
      <Tile icon={AppWindow} className="size-9" />
      <span className="block w-10 border-t-2 border-dashed border-[var(--pv-accent)]" />
      <Tile icon={icon(INTEGRATION_ICONS, value, Puzzle)} on className="size-11" />
    </Stage>
  ),

  stackMode: ({ value }) => (
    <Stage>
      {value === "custom" ? <SlidersHorizontal className="size-7 shrink-0 text-[var(--pv-ink)]" /> : <Sparkles className="size-7 shrink-0 text-[var(--pv-accent)]" />}
      <StackLayers open={value !== "custom"} />
    </Stage>
  ),

  stackPreset: ({ value }) => {
    const preset = stackPresetById(value);
    return (
      <Stage>
        <StackLayers names={preset && [preset.language, preset.framework, preset.database]} />
      </Stage>
    );
  },

  // Part of the site itself, unlike an integration.
  features: ({ value, context: { category } }) => (
    <Stage className="gap-0">
      <Tile icon={AppWindow} className="size-11" />
      <span className="block w-6 border-t-2 border-[var(--pv-accent)]" />
      <FeatureTile id={value} category={category} on />
    </Stage>
  ),

  // First release, then this feature in a later one.
  laterFeatures: ({ value, context: { category } }) => (
    <Stage className="gap-0">
      <Line className={cn("w-5 rounded-r-none", ACCENT_LINE)} />
      <Tile icon={Flag} on className="rounded-full" />
      <span className="block w-6 border-t-2 border-dashed border-[var(--pv-muted)]" />
      <FeatureTile id={value} category={category} className="border-dashed border-[var(--pv-muted)]" />
    </Stage>
  ),

  scaleUsers: ({ value }) => {
    const { people, size } = pick(
      { small: { people: 3, size: "size-7" }, medium: { people: 12, size: "size-5" }, large: { people: 48, size: "size-3" } },
      value,
      { people: 1, size: "size-7" },
    );
    return (
      <Stage className="flex-wrap content-center gap-0.5 px-6 text-[var(--pv-accent)]">
        {Array.from({ length: people }, (_, i) => (
          <UserRound key={i} className={size} />
        ))}
      </Stage>
    );
  },

  scaleRelease: ({ value }) => (
    <Stage className="gap-1.5">
      {value === "2w" && <Month weeks={2} className="w-14" />}
      {value === "1to3m" && [5, 5, 5].map((weeks, i) => <Month key={i} weeks={weeks} className="w-12" />)}
      {value !== "2w" && value !== "1to3m" && (
        <>
          <Month weeks={0} className="w-12 opacity-60" />
          <Line className={cn("w-3", ACCENT_LINE)} />
          <Line className="w-2" />
          <Line className="w-1" />
          <Hourglass className="size-7 text-[var(--pv-accent)]" />
        </>
      )}
    </Stage>
  ),
};
