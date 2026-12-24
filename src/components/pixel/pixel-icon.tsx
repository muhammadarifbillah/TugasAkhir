import {
  Bug,
  Check,
  FileText,
  Lock,
  ScanSearch,
  ShieldCheck,
  Terminal,
  type LucideIcon,
} from "lucide-react";

export type PixelIconName = "shield" | "scanner" | "terminal" | "lock" | "file" | "bug" | "check";

const ICONS: Record<PixelIconName, LucideIcon> = {
  shield: ShieldCheck,
  scanner: ScanSearch,
  terminal: Terminal,
  lock: Lock,
  file: FileText,
  bug: Bug,
  check: Check,
};

/** Line icon with the wizard's old name API; kept so callers need no changes. */
export function PixelIcon({
  name,
  size = 16,
  title,
  className,
}: {
  name: PixelIconName;
  size?: 16 | 24 | 32;
  title?: string;
  className?: string;
}) {
  const Icon = ICONS[name];
  return (
    <Icon
      size={size}
      strokeWidth={1.75}
      className={className}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      {title && <title>{title}</title>}
    </Icon>
  );
}
