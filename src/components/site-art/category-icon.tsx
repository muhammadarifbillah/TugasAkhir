import { Braces, Building2, GraduationCap, Layers, LayoutDashboard, Newspaper, ShoppingBag, Stethoscope, Store, type LucideIcon } from "lucide-react";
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
};

/** `null` is a custom project with no category: a neutral icon. */
export function CategoryIcon({ id, className }: { id: CategoryId | null; className?: string }) {
  const Icon = id ? ICONS[id] : Layers;
  return <Icon aria-hidden="true" className={className} />;
}
