import {
  BedDouble,
  BookOpen,
  Braces,
  Briefcase,
  Building2,
  GraduationCap,
  HandHeart,
  Layers,
  LayoutDashboard,
  MessagesSquare,
  Newspaper,
  Palette,
  PenLine,
  School,
  ShoppingBag,
  Stethoscope,
  Store,
  Ticket,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";
import type { CategoryId } from "@/lib/site-categories";

const ICONS: Record<CategoryId, LucideIcon> = {
  marketplace: Store,
  ecommerce: ShoppingBag,
  lms: GraduationCap,
  saas: LayoutDashboard,
  clinic: Stethoscope,
  company: Building2,
  news: Newspaper,
  api: Braces,
  portfolio: Palette,
  blog: PenLine,
  restaurant: UtensilsCrossed,
  hotel: BedDouble,
  event: Ticket,
  nonprofit: HandHeart,
  community: MessagesSquare,
  jobs: Briefcase,
  school: School,
  docs: BookOpen,
};

/** `null` is a custom project with no category: a neutral icon. */
export function CategoryIcon({ id, className }: { id: CategoryId | null; className?: string }) {
  const Icon = id ? ICONS[id] : Layers;
  return <Icon aria-hidden="true" className={className} />;
}
