/**
 * Annex A controls most closely tied to secure development. Names are per
 * ISO/IEC 27001:2022; the app maps tasks to them conceptually, never claims
 * certification.
 */
export const SECURE_DEVELOPMENT_CONTROLS: readonly {
  code: string;
  name: { en: string; id: string };
}[] = [
  { code: "A.8.25", name: { en: "Secure development life cycle", id: "Siklus hidup pengembangan aman" } },
  { code: "A.8.26", name: { en: "Application security requirements", id: "Persyaratan keamanan aplikasi" } },
  { code: "A.8.27", name: { en: "Secure system architecture and engineering principles", id: "Arsitektur sistem aman dan prinsip rekayasa" } },
  { code: "A.8.28", name: { en: "Secure coding", id: "Pengodean aman" } },
  { code: "A.8.29", name: { en: "Security testing in development and acceptance", id: "Pengujian keamanan dalam pengembangan dan penerimaan" } },
];
