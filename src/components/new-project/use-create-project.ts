"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { csrfFetch } from "@/lib/csrf-client";
import { patErrorText } from "@/lib/github-connection";
import type { Dictionary } from "@/lib/i18n";
import { clearDraft } from "@/lib/wizard-draft";
import type { CreateProjectPayload, WizardStep } from "@/lib/wizard-model";
import { createProjectErrorText } from "./create-error";
import { GITHUB_CHOICE_DEFAULT, type GithubChoiceValue, connectProjectRepo, shouldWarnGithubEmpty, wantsGithubConnect } from "./github-choice";
import { focusField } from "./option-group";

/** Creates the project from step 7, with its GitHub token and repository. */
export function useCreateProject({
  dict,
  lang,
  userId,
  step,
  payload,
}: {
  dict: Dictionary;
  lang: string;
  userId?: string;
  step: WizardStep;
  payload: CreateProjectPayload | null;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [githubWarned, setGithubWarned] = useState(false);
  const [pat, setPat] = useState("");
  const [githubChoice, setGithubChoice] = useState<GithubChoiceValue>(GITHUB_CHOICE_DEFAULT);
  const [githubWarning, setGithubWarning] = useState<{ projectId: string; message: string } | null>(null);
  const submitting = useRef(false);
  const submitted = useRef(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    // Enter in a field of steps 1-6 does not create a project.
    if (step !== 7 || submitting.current || submitted.current) return;
    if (!payload) {
      focusField("details.missing");
      return;
    }
    if (shouldWarnGithubEmpty(githubChoice, githubWarned)) {
      setGithubWarned(true);
      document.getElementById("githubExistingRepo")?.focus();
      return;
    }
    submitting.current = true;
    setLoading(true);
    setError(null);
    const stop = () => {
      submitting.current = false;
      setLoading(false);
    };

    // Validate the optional token before creating the project so a bad token
    // cannot leave a project behind without the repo push it was meant for.
    if (pat.trim()) {
      try {
        const gh = await csrfFetch("/api/user/github", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pat: pat.trim() }),
        });
        if (!gh.ok) {
          const data = (await gh.json().catch(() => null)) as { code?: string } | null;
          setError(patErrorText(data?.code, dict));
          stop();
          return;
        }
      } catch {
        setError(dict.settings.githubPatUnreachable);
        stop();
        return;
      }
    }

    try {
      const res = await csrfFetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as { project?: { id: string }; code?: string };
      if (data.code === "PROMPT_REJECTED") {
        setError(dict.studio.promptRejected);
        stop();
        return;
      }
      if (!res.ok || !data.project) {
        setError(createProjectErrorText(res.status, dict));
        stop();
        return;
      }
      submitted.current = true;
      if (userId) clearDraft(userId);
      // The project already exists here: a GitHub failure only warns, it never undoes the project.
      if (wantsGithubConnect(githubChoice)) {
        const githubError = await connectProjectRepo(data.project.id, githubChoice, dict);
        if (githubError) {
          setGithubWarning({
            projectId: data.project.id,
            message: dict.dashboard.githubRepoFailed.replace("{error}", githubError),
          });
          stop();
          return;
        }
      }
      // Still busy: the page stays here until the studio has loaded.
      router.push(`/${lang}/studio/${data.project.id}/analysis`);
    } catch {
      setError(dict.dashboard.failedCreateProject);
      stop();
    }
  }

  return { loading, error, setError, githubWarned, pat, setPat, githubChoice, setGithubChoice, githubWarning, submitted, onSubmit };
}
