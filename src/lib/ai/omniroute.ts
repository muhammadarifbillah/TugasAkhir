// Tanpa import: prisma/seed.ts (tsx, di luar Next) ikut memuat berkas ini.
export const OMNIROUTE_DEFAULT_BASE_URL = "https://router.bullsh.id/v1";

/** `OMNIROUTE_BASE_URL` bila terisi; nilai kosong atau spasi dianggap tidak diatur. */
export function omnirouteBaseUrl(value = process.env.OMNIROUTE_BASE_URL): string {
  return value?.trim() || OMNIROUTE_DEFAULT_BASE_URL;
}
