import { ArrowRight, Bell, FileInput, Heart, Hexagon, House, ImagePlus, MonitorSmartphone, Moon, PenLine, Search, Sparkles, Sun, type LucideIcon } from "lucide-react";
import type { DesignPrefs } from "@/lib/design-prefs";
import type { LayoutId } from "@/lib/layout-styles";
import { cn } from "@/lib/utils";
import { PagePattern, Picture, StyledIcon } from "./page-pattern";
import { ACCENT_LINE, INK_LINE, Line, SiteStage, Stage, pick, siteLook, type Drawings } from "./option-preview-parts";
import { DeviceFrame, SitePage, themePaint, type Device } from "./theme-preview";

type Look = ReturnType<typeof siteLook>;

/** A framed page of the site on a device. */
function Framed({ look, device }: { look: Look; device: Device }) {
  return (
    <Stage className="items-stretch py-1.5">
      <DeviceFrame device={device} theme={look.theme} palette={look.palette} className={device === "mobile" ? "w-20" : "w-full"}>
        <SitePage {...look} role="list" layout="auto" device={device} />
      </DeviceFrame>
    </Stage>
  );
}

/** A bare page in one colour mode, with the sun or the moon on it. */
function ModePage({ look, icon: Icon }: { look: Look; icon: LucideIcon }) {
  return (
    <SiteStage look={look} className="relative flex-1 items-stretch overflow-hidden">
      <SitePage {...look} role="home" layout="auto" device="desktop" />
      <span className="absolute bottom-1.5 right-1.5 flex size-6 items-center justify-center rounded-full bg-[var(--pv-accent)] text-[var(--pv-on-accent)]">
        <Icon className="size-3.5" />
      </span>
    </SiteStage>
  );
}

/** Words someone still has to write: an outline where the text will go. */
const BLANK = "h-1.5 border border-dashed border-[var(--pv-muted)] bg-transparent opacity-100";

export const DESIGN_DRAWINGS: Drawings<
  "layouts" | "targets" | "colorMode" | "navigation" | "imagery" | "iconStyle" | "density" | "textScale" | "motionLevel" | "logo" | "contentSource"
> = {
  // The two pages that follow the style in nearly every type; left to the AI they are only an outline.
  layouts: ({ value, context }) => {
    const look = siteLook(context);
    const paint = themePaint(look.theme, look.palette);
    const auto = value === "auto";
    const open = `1px dashed ${paint.muted}`;
    return (
      <SiteStage look={look} className="relative items-stretch gap-2">
        {(["home", "list"] as const).map((role) => (
          <span key={role} data-undecided={auto || undefined} className={cn("flex min-w-0 flex-1 flex-col overflow-hidden", auto && "opacity-45")}>
            <PagePattern
              role={role}
              layout={value as LayoutId}
              paint={auto ? { ...paint, panel: { ...paint.panel, background: "transparent", border: open }, media: { border: open, borderRadius: paint.media.borderRadius } } : paint}
            />
          </span>
        ))}
        {auto && (
          <span className="absolute inset-0 m-auto flex size-9 items-center justify-center rounded-full bg-[var(--pv-accent)] text-[var(--pv-on-accent)]">
            <Sparkles className="size-5" />
          </span>
        )}
      </SiteStage>
    );
  },

  targets: ({ value, context }) => <Framed look={siteLook(context)} device={value === "mobile" ? "mobile" : "desktop"} />,

  colorMode: ({ value, context }) => {
    const byDevice = value === "device";
    const light = <ModePage look={siteLook(context, { colorMode: "light" })} icon={byDevice ? MonitorSmartphone : Sun} />;
    const dark = <ModePage look={siteLook(context, { colorMode: "dark" })} icon={byDevice ? MonitorSmartphone : Moon} />;
    return (
      <span className="flex h-full">
        {value !== "dark" && light}
        {value !== "light" && dark}
      </span>
    );
  },

  navigation: ({ value, context }) => {
    const { targets } = context;
    // The bottom bar and the compact menu belong to small screens; the others follow the platform (none chosen yet: a browser).
    const phone = value === "bottomNav" || value === "hamburger" || (targets.length > 0 && !targets.includes("web"));
    return <Framed look={siteLook(context, { navigation: value as DesignPrefs["navigation"] })} device={phone ? "mobile" : "desktop"} />;
  },

  imagery: ({ value, context }) => {
    const look = siteLook(context, { imagery: value as DesignPrefs["imagery"] });
    const minimal = value === "minimal";
    return (
      <SiteStage look={look} className="items-stretch">
        {minimal ? (
          <span className="flex w-2/5 items-center justify-center text-5xl font-semibold leading-none">Aa</span>
        ) : (
          <span className="relative block w-3/5 overflow-hidden rounded-md">
            <Picture imagery={look.design.imagery} paint={look.palette} />
          </span>
        )}
        <span className="flex flex-1 flex-col justify-center gap-1.5">
          <Line className={cn("h-1.5 w-4/5", INK_LINE)} />
          <Line />
          <Line className="w-3/5" />
        </span>
      </SiteStage>
    );
  },

  iconStyle: ({ value, context }) => {
    const look = siteLook(context, { iconStyle: value as DesignPrefs["iconStyle"] });
    return (
      <SiteStage look={look} className="justify-around">
        {[House, Search, Heart, Bell].map((glyph, i) => (
          <span key={i} className={cn("flex w-1/5 flex-col items-center gap-2", i ? "text-[var(--pv-ink)]" : "text-[var(--pv-accent)]")}>
            <StyledIcon icon={glyph} iconStyle={look.design.iconStyle} className="size-6" />
            <Line className={cn(value === "none" ? "h-2 w-full" : "w-3/4", i ? INK_LINE : ACCENT_LINE)} />
          </span>
        ))}
      </SiteStage>
    );
  },

  density: ({ value, context }) => {
    // Bare rows of text: icons and large letters would set the row height instead of the spacing.
    const look = siteLook(context, { density: value as DesignPrefs["density"], textScale: "standard", iconStyle: "none" });
    return (
      <SiteStage look={look} className="items-start">
        <PagePattern role="list" layout="focused" paint={themePaint(look.theme, look.palette, look.design)} />
      </SiteStage>
    );
  },

  textScale: ({ value, context }) => {
    const huge = value === "xlarge";
    const large = value === "large" || huge;
    return (
      <SiteStage look={siteLook(context)} className="gap-4 px-4">
        <span className={cn("w-16 text-center font-semibold leading-none", huge ? "text-7xl" : large ? "text-5xl" : "text-2xl")}>Aa</span>
        <span className={cn("flex flex-1 flex-col", large ? "gap-2.5" : "gap-1.5")}>
          {(huge ? ["w-4/5"] : large ? ["", "w-3/5"] : ["", "w-11/12", "", "w-3/5"]).map((width, i) => (
            <Line key={i} className={cn(huge ? "h-5" : large && "h-2.5", width, !i && INK_LINE)} />
          ))}
        </span>
      </SiteStage>
    );
  },

  motionLevel: ({ value, context }) => {
    // Where the moving card came from: none, one step, or a swing.
    const trail = pick({ scroll: ["translate-y-9", "translate-y-6", "translate-y-3"], subtle: ["-translate-x-3"], expressive: ["-translate-x-14 translate-y-4 -rotate-[24deg]", "-translate-x-10 -translate-y-1 -rotate-12", "-translate-x-4 -translate-y-3 rotate-6"] }, value, []);
    const move = pick(
      {
        subtle: "translate-x-1 motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-hover/choice:translate-x-2",
        expressive:
          "translate-x-4 rotate-12 motion-safe:transition-transform motion-safe:duration-500 motion-safe:ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-safe:group-hover/choice:translate-x-10 motion-safe:group-hover/choice:rotate-[24deg]",
      },
      value,
      "",
    );
    const card = "absolute left-1/2 top-1/2 -ml-5 -mt-4 block h-8 w-10 rounded-md";
    return (
      <SiteStage look={siteLook(context)} className="relative">
        {trail.map((from, i) => (
          <span key={i} className={cn(card, "border border-dashed border-[var(--pv-accent)]", from)} style={{ opacity: (i + 2) / (trail.length + 2) }} />
        ))}
        <span className={cn(card, "bg-[var(--pv-accent)]", move)} />
      </SiteStage>
    );
  },

  logo: ({ value, context, dict }) => {
    const { name } = context.design.brand;
    return (
      <SiteStage look={siteLook(context)} className="px-4">
        {value === "monogram" && (
          <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-[var(--pv-accent)] text-xl font-bold leading-none text-[var(--pv-on-accent)]">
            {(name || "A").slice(0, 1).toUpperCase()}
          </span>
        )}
        {value === "symbol" && <Hexagon className="size-12 shrink-0 fill-[var(--pv-accent)] text-[var(--pv-accent)]" />}
        {value === "later" && (
          <span className="flex size-12 shrink-0 items-center justify-center rounded-lg border-2 border-dashed border-[var(--pv-accent)] text-[var(--pv-accent)]">
            <ImagePlus className="size-6" />
          </span>
        )}
        <span className={cn("truncate font-bold leading-tight", value === "text" ? "text-2xl" : "text-sm")}>{name || dict.wizard.design.brand.logo.label}</span>
      </SiteStage>
    );
  },

  contentSource: ({ value, context }) => {
    const written = (
      <span className="flex items-center gap-2 text-[var(--pv-accent)]">
        <Sparkles className="size-5 shrink-0" />
        <span className="flex flex-1 flex-col gap-1.5">
          <Line className={INK_LINE} />
          <Line className="w-11/12" />
          <Line className="w-2/3" />
        </span>
      </span>
    );
    const blank = (
      <span className="flex items-center gap-2">
        <PenLine className="size-5 shrink-0" />
        <span className="flex flex-1 flex-col gap-1.5">
          <Line className={BLANK} />
          <Line className={cn(BLANK, "w-2/3")} />
        </span>
      </span>
    );
    if (value === "import")
      return (
        <SiteStage look={siteLook(context)} className="px-4">
          <FileInput className="size-8 shrink-0" />
          <ArrowRight className="size-5 shrink-0 text-[var(--pv-accent)]" />
          <span className="flex w-1/2 flex-col gap-1.5">
            <Line className={ACCENT_LINE} />
            <Line className="w-11/12" />
            <Line className="w-2/3" />
          </span>
        </SiteStage>
      );
    return (
      <SiteStage look={siteLook(context)} className="flex-col items-stretch px-4">
        {value !== "mine" && written}
        {value !== "aiSample" && blank}
      </SiteStage>
    );
  },
};
