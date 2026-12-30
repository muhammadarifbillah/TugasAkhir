/** The words around the user's choices in the texts Stage 1 gets from the brief, in the language of the project. */
import type { Dictionary } from "./i18n";
import { ownEntry } from "./wizard-options";

type Labels = Omit<Dictionary["wizard"]["seed"], "data">;

export interface SeedWords extends Labels {
  goalName: (id: string) => string;
  dataLine: (tag: string) => string;
}

export function seedWords(dict: Dictionary): SeedWords {
  const { seed, ux, security } = dict.wizard;
  const nameOf = (items: unknown, id: string) => (ownEntry(items, id) as { name: string } | undefined)?.name ?? id;
  return {
    ...seed,
    goalName: (id) => nameOf(ux.primaryGoal.items, id),
    dataLine: (tag) => {
      const level = ownEntry(seed.data, tag);
      return nameOf(security.data.items, tag) + (level ? ` (${level})` : "");
    },
  };
}

const EARLIER_DATA: Record<string, string> = {
  account: "account data (personal data / PII)",
  contact: "contact details (personal data / PII)",
  payment: "payment data (sensitive financial data)",
  health: "health data (sensitive personal data)",
  identity: "identity documents (sensitive personal data)",
  files: "uploaded files (may contain personal data)",
  location: "location data (personal data)",
  content: "published content (public unless marked private)",
  usage: "usage history (behavioural data)",
  academic: "academic records (personal data)",
  employment: "job application data (personal data)",
};

/** How these texts were written in every language before they followed the project's. Approved projects still hold them. */
export const EARLIER_WORDS: SeedWords = {
  problem: "Problem",
  audience: "Audience",
  value: "Value",
  platforms: "Platforms",
  features: "MVP features",
  later: "Later phase",
  goal: "Primary visitor goal",
  colorMode: "Color mode",
  navigation: "Navigation",
  waived: "Accepted risk (user chose not to implement)",
  noData: "none: no personal data is handled (public)",
  goalName: (id) => id,
  dataLine: (tag) => `${tag}: ${EARLIER_DATA[tag] ?? tag}`,
};
