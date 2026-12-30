import type { ReactNode } from "react";
import {
  Activity,
  ArrowRight,
  AtSign,
  Baby,
  Ban,
  BellRing,
  Bot,
  Braces,
  Bug,
  BriefcaseBusiness,
  Building2,
  CalendarClock,
  ChartLine,
  Check,
  ClipboardCheck,
  ClipboardList,
  Code,
  Coins,
  Contact,
  Cookie,
  CreditCard,
  Crown,
  Database,
  DatabaseBackup,
  DoorOpen,
  Download,
  Eye,
  EyeOff,
  FileKey,
  FileLock,
  FileSignature,
  FileText,
  FileType,
  Files,
  Fingerprint,
  Flag,
  FolderLock,
  Gauge,
  Globe,
  GraduationCap,
  Handshake,
  Landmark,
  Hash,
  HeartPulse,
  IdCard,
  Infinity as InfinityIcon,
  Key,
  KeyRound,
  Link,
  LockKeyhole,
  Mail,
  MailCheck,
  MapPin,
  MessagesSquare,
  Minimize2,
  Package,
  PackageCheck,
  Receipt,
  RefreshCw,
  RotateCcwKey,
  ScanSearch,
  School,
  ScrollText,
  Server,
  Shield,
  ShieldAlert,
  ShieldBan,
  ShieldCheck,
  ShoppingBag,
  Shuffle,
  Siren,
  Smartphone,
  Split,
  Stethoscope,
  Tags,
  Timer,
  Trash2,
  TriangleAlert,
  UserCheck,
  UserLock,
  UsersRound,
  VenetianMask,
  Webhook,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { AuthId, OpsId, RegulationId, SecurityDataTag } from "@/lib/security-controls";
import { cn } from "@/lib/utils";
import { controlState } from "@/lib/wizard-info";
import { ACCENT_LINE, BOX, INK_LINE, Line, Stage, Tile, icon, pick, type Drawings } from "./option-preview-parts";

const DATA_ICONS: Record<SecurityDataTag, LucideIcon> = {
  account: AtSign,
  contact: Contact,
  payment: CreditCard,
  health: HeartPulse,
  identity: IdCard,
  files: Files,
  location: MapPin,
  content: FileText,
  usage: Activity,
  academic: GraduationCap,
  employment: BriefcaseBusiness,
};
const REGULATION_ICONS: Record<RegulationId, LucideIcon> = { pdp: UserLock, pci: CreditCard, health: HeartPulse, minors: Baby, gdpr: Globe, consumer: ShoppingBag, pse: Landmark };

/** One glyph per control, so a long list can be scanned. */
const CONTROL_ICONS: Record<string, LucideIcon> = {
  "auth.passwordHash": Hash,
  "auth.rateLimitLogin": Timer,
  "auth.secureSession": Cookie,
  "auth.passwordReset": RotateCcwKey,
  "auth.emailVerify": MailCheck,
  "auth.mfaAdmin": Fingerprint,
  "auth.oauthState": Handshake,
  "access.rbac": UsersRound,
  "access.ownershipCheck": UserCheck,
  "access.tenantIsolation": Building2,
  "access.adminArea": Crown,
  "access.leastPrivilege": Key,
  "access.adminAuditLog": ScrollText,
  "privacy.encryptAtRest": FileLock,
  "privacy.dataMinimization": Minimize2,
  "privacy.maskSensitive": EyeOff,
  "privacy.pdpConsent": FileSignature,
  "privacy.exportDelete": Download,
  "privacy.retentionAuto": CalendarClock,
  "payment.noCardStorage": CreditCard,
  "payment.webhookVerify": Webhook,
  "payment.serverPricing": Tags,
  "payment.stockLock": PackageCheck,
  "payment.txAuditReconcile": Receipt,
  "payment.limitAnomaly": ChartLine,
  "payment.txNotify": BellRing,
  "health.encryptFields": HeartPulse,
  "health.recordAccessLog": ClipboardList,
  "health.explicitConsent": ClipboardCheck,
  "health.separateMedicalData": Split,
  "health.noAiDiagnosis": Stethoscope,
  "minors.parentalConsent": Baby,
  "minors.studentDataPrivate": GraduationCap,
  "minors.committeeAccess": School,
  "files.typeSizeLimit": FileType,
  "files.malwareScan": Bug,
  "files.privateStorage": FolderLock,
  "files.randomName": Shuffle,
  "files.shortLivedUrl": Link,
  "ugc.sanitizeHtml": Code,
  "ugc.csp": ShieldBan,
  "ugc.moderationReport": Flag,
  "ugc.antiSpam": Ban,
  "ugc.postRateLimit": MessagesSquare,
  "forms.honeypotCaptcha": Bot,
  "forms.rateLimit": Gauge,
  "forms.csrf": FileKey,
  "api.scopedTokens": KeyRound,
  "api.keyRotation": RefreshCw,
  "api.rateLimit": Zap,
  "api.schemaValidation": Braces,
  "api.secretsServer": Server,
  "ai.promptInjection": ShieldAlert,
  "ai.dataLeak": VenetianMask,
  "ai.outputHandling": ScanSearch,
  "ai.usageLimit": Coins,
  "ai.humanReview": Eye,
  "baseline.httpsHeaders": LockKeyhole,
  "baseline.dependencyCheck": Package,
  "baseline.backups": DatabaseBackup,
  "baseline.loggingMonitoring": Activity,
  "baseline.incidentResponse": Siren,
};
/** Controls that forbid what their glyph shows. */
const FORBIDS = ["payment.noCardStorage", "health.noAiDiagnosis"];

const FIELD = cn(BOX, "flex h-4 w-24 items-center gap-1.5 px-1.5");
const dots = (n: number, className: string) => Array.from({ length: n }, (_, i) => <Line key={i} className={className} />);

const LOGINS: Record<AuthId, ReactNode> = {
  none: (
    <Stage>
      <DoorOpen className="size-9 text-[var(--pv-accent)]" />
      <ArrowRight className="size-4" />
      <span className={cn(BOX, "flex w-16 flex-col gap-1 p-1.5")}>
        <Line className={INK_LINE} />
        <Line />
        <Line className="w-2/3" />
      </span>
    </Stage>
  ),
  emailPassword: (
    <Stage className="flex-col gap-1">
      <span className={FIELD}>
        <Mail className="size-2.5 shrink-0 text-[var(--pv-accent)]" />
        <Line className={cn("w-3/5", INK_LINE)} />
      </span>
      <span className={FIELD}>
        <KeyRound className="size-2.5 shrink-0 text-[var(--pv-accent)]" />
        <span className="flex gap-0.5">{dots(6, cn("size-1", INK_LINE))}</span>
      </span>
      <Line className={cn("h-2.5 w-24 rounded", ACCENT_LINE)} />
    </Stage>
  ),
  magicLink: (
    <Stage className="gap-2">
      <Mail className="size-9" />
      <Link className="size-5 text-[var(--pv-accent)]" />
      <Tile icon={Check} on />
    </Stage>
  ),
  passkey: (
    <Stage>
      <Smartphone className="size-9" />
      <Fingerprint className="size-10 text-[var(--pv-accent)]" />
    </Stage>
  ),
  sso: (
    <Stage className="gap-1.5">
      <Tile icon={Building2} on className="size-9" />
      <Line className="w-3" />
      <Tile icon={KeyRound} />
      <Line className="w-3" />
      <DoorOpen className="size-8" />
    </Stage>
  ),
  social: (
    <Stage className="gap-2">
      {["bg-[var(--pv-accent)]", "bg-[var(--pv-ink)]", "bg-[var(--pv-muted)]"].map((look) => (
        <span key={look} className={cn("flex size-9 items-end justify-center overflow-hidden rounded-full", look)}>
          <span className="mb-1 flex flex-col items-center gap-0.5">
            <Line className="size-2.5 bg-[var(--pv-surface)] opacity-100" />
            <Line className="h-2 w-5 rounded-t-full bg-[var(--pv-surface)] opacity-100" />
          </span>
        </span>
      ))}
    </Stage>
  ),
  otp: (
    <Stage className="gap-1">
      {Array.from({ length: 6 }, (_, i) => (
        <span key={i} className={cn(BOX, "flex h-8 w-5 items-center justify-center rounded", i === 3 && "border-[var(--pv-accent)] ring-1 ring-[var(--pv-accent)]")}>
          {i < 3 && <Line className={cn("size-2", INK_LINE)} />}
        </span>
      ))}
    </Stage>
  ),
  mfa: (
    <Stage className="gap-1.5">
      <Tile icon={KeyRound} className="size-9" />
      <Line className="w-3" />
      <Tile icon={Smartphone} className="size-9" />
      <ArrowRight className="size-4" />
      <ShieldCheck className="size-9 text-[var(--pv-accent)]" />
    </Stage>
  ),
};

const OPS: Record<OpsId, ReactNode> = {
  auditLog: (
    <Stage>
      <ScrollText className="size-8 shrink-0 text-[var(--pv-accent)]" />
      <span className="flex flex-col gap-1.5 border-l-2 border-[var(--pv-muted)] pl-2">
        {["w-20", "w-14", "w-16"].map((width) => (
          <span key={width} className="flex items-center gap-1.5">
            <Line className={cn("-ml-[11px] size-1.5", ACCENT_LINE)} />
            <Line className={width} />
          </span>
        ))}
      </span>
    </Stage>
  ),
  backup: (
    <Stage className="gap-2">
      <Database className="size-9 text-[var(--pv-ink)]" />
      <ArrowRight className="size-4" />
      <DatabaseBackup className="size-9 text-[var(--pv-accent)]" />
    </Stage>
  ),
  recoveryTest: (
    <Stage className="gap-2">
      <DatabaseBackup className="size-9" />
      <RefreshCw className="size-5 text-[var(--pv-accent)]" />
      <Tile icon={Check} on />
    </Stage>
  ),
  monitoring: (
    <Stage>
      <Activity className="size-10 text-[var(--pv-accent)]" />
      <BellRing className="size-7" />
    </Stage>
  ),
  updates: (
    <Stage>
      <Package className="size-9" />
      <RefreshCw className="size-8 text-[var(--pv-accent)]" />
    </Stage>
  ),
  rateLimit: (
    <Stage>
      <Gauge className="size-8 text-[var(--pv-accent)]" />
      <span className="relative flex h-10 items-end gap-1">
        {["h-3", "h-5", "h-7", "h-7", "h-7"].map((height, i) => (
          <Line key={i} className={cn("w-2 rounded-none", height, INK_LINE)} />
        ))}
        <span className="absolute inset-x-0 bottom-7 block border-t-2 border-dashed border-[var(--pv-accent)]" />
      </span>
    </Stage>
  ),
  incidentResponse: (
    <Stage className="gap-1.5">
      <Siren className="size-9 text-destructive" />
      <ArrowRight className="size-4" />
      <Tile icon={Wrench} />
      <ArrowRight className="size-4" />
      <Tile icon={Check} on />
    </Stage>
  ),
};

const PLAIN = (
  <Stage>
    <Shield className="size-8" />
    <Line className="w-16" />
  </Stage>
);

export const SECURITY_DRAWINGS: Drawings<"securityLevel" | "auth" | "data" | "regulations" | "ops" | "retention" | "controls"> = {
  securityLevel: ({ value }) => {
    const { icon: Icon, size, on } = pick(
      { standard: { icon: ShieldCheck, size: "size-10", on: 2 }, strict: { icon: LockKeyhole, size: "size-12", on: 3 } },
      value,
      { icon: Shield, size: "size-8", on: 1 },
    );
    return (
      <Stage className="gap-4">
        <Icon className={cn("text-[var(--pv-accent)]", size)} />
        <span className="flex flex-col gap-1">
          {[1, 2, 3].map((rule) => (
            <span key={rule} className="flex items-center gap-1.5">
              <span className={cn("flex size-3.5 items-center justify-center rounded-sm border border-[var(--pv-muted)]", rule <= on && "border-transparent bg-[var(--pv-accent)] text-[var(--pv-on-accent)]")}>
                {rule <= on && <Check className="size-2.5" />}
              </span>
              <Line className={cn("w-14", rule <= on && INK_LINE)} />
            </span>
          ))}
        </span>
      </Stage>
    );
  },

  auth: ({ value }) => pick<ReactNode>(LOGINS, value, PLAIN),

  data: ({ value }) => (
    <Stage>
      <Tile icon={icon(DATA_ICONS, value, Database)} on className="size-10" />
      <span className={cn(BOX, "flex w-24 flex-col gap-1.5 p-1.5")}>
        {["w-1/2", "w-3/4", "w-2/5"].map((width) => (
          <span key={width} className="flex items-center gap-1.5">
            <Line className="w-3" />
            <Line className={cn(width, INK_LINE)} />
          </span>
        ))}
      </span>
    </Stage>
  ),

  regulations: ({ value }) => (
    <Stage>
      <span className={cn(BOX, "relative flex h-full w-24 flex-col gap-1.5 rounded-sm p-2")}>
        <Line className={cn("w-3/5", INK_LINE)} />
        <Line className="w-3/4" />
        <Line className="w-1/2" />
        <Tile icon={icon(REGULATION_ICONS, value, ScrollText)} on className="absolute -right-4 bottom-1 size-9 rounded-full" />
      </span>
    </Stage>
  ),

  ops: ({ value }) => pick<ReactNode>(OPS, value, PLAIN),

  // Six half years: how many of them the data is kept, and what happens then.
  retention: ({ value }) => {
    const kept = pick({ "30d": 0, "6m": 1, "1y": 2, "3y": 5 }, value, 6);
    return (
      <Stage className="gap-2">
        <span className="flex gap-0.5">
          {Array.from({ length: 6 }, (_, i) => (
            <span
              key={i}
              className={cn("block h-5 w-4 rounded-sm border", i < kept ? "border-[var(--pv-accent)] bg-[var(--pv-accent)]" : "border-dashed border-[var(--pv-muted)]")}
            />
          ))}
        </span>
        {value === "untilDeleted" ? <InfinityIcon className="size-7 text-[var(--pv-accent)]" /> : <Trash2 className="size-6" />}
      </Stage>
    );
  },

  controls: ({ value, context }) => {
    const state = controlState(context.security, value);
    const optional = context.profile.controls.find((c) => c.id === value)?.status !== "required";
    return (
      <Stage>
        <Tile
          icon={icon(CONTROL_ICONS, value, Shield)}
          on={state === "active"}
          crossed={FORBIDS.includes(value)}
          className={cn("size-10", optional && "border-dashed", state !== "active" && "opacity-70")}
        />
        <span className="flex w-16 flex-col gap-1.5">
          <Line className={INK_LINE} />
          <Line className="w-2/3" />
        </span>
        <span data-control-state={state} className="flex w-9 justify-center">
          {state === "waived" ? (
            <TriangleAlert className="size-6 text-warning" />
          ) : (
            <span className={cn("flex h-5 w-9 items-center rounded-full border border-[var(--pv-muted)] p-0.5", state === "active" && "justify-end border-transparent bg-[var(--pv-accent)]")}>
              <span className={cn("block size-3.5 rounded-full", state === "active" ? "bg-[var(--pv-on-accent)]" : "bg-[var(--pv-muted)]")} />
            </span>
          )}
        </span>
      </Stage>
    );
  },
};
