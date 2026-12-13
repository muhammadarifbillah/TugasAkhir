"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ComponentProps } from "react";
import { loader } from "@monaco-editor/react";
import { useTheme } from "next-themes";

function subscribeDomTheme(onChange: () => void) {
  if (typeof document === "undefined") return () => {};
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => observer.disconnect();
}

function getDomDarkSnapshot() {
  return typeof document !== "undefined" && document.documentElement.classList.contains("dark");
}

function getDomServerSnapshot() {
  return false;
}

function useMonacoThemeName(): "fuse-midnight" | "fuse-pearl" {
  const { resolvedTheme } = useTheme();
  const domDark = useSyncExternalStore(subscribeDomTheme, getDomDarkSnapshot, getDomServerSnapshot);
  return domDark || resolvedTheme === "dark" ? "fuse-midnight" : "fuse-pearl";
}

// Serve Monaco from our own origin (copied to public/monaco/vs by
// scripts/copy-monaco.mjs) instead of the jsdelivr CDN. The path must be
// absolute (with origin) because Monaco's language workers are created from
// blob: URLs, where a root-relative path like "/monaco/vs" fails to resolve.
if (typeof window !== "undefined") {
  loader.config({ paths: { vs: `${window.location.origin}/monaco/vs` } });
}

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), { ssr: false });

const DiffEditor = dynamic(() => import("@monaco-editor/react").then((m) => m.DiffEditor), {
  ssr: false,
});

interface FileEditorProps {
  value: string;
  language?: string;
  onChange?: (value: string) => void;
  readOnly?: boolean;
  loadingLabel?: string;
  revealLine?: number | null;
  /** Changes on every reveal request so clicking the same location again re-reveals it. */
  revealKey?: number;
  fontSize?: number;
}

const EXT_LANG: Record<string, string> = {
  ts: "typescript",
  tsx: "typescript",
  js: "javascript",
  jsx: "javascript",
  json: "json",
  md: "markdown",
  yml: "yaml",
  yaml: "yaml",
  css: "css",
  html: "html",
  py: "python",
  go: "go",
  sql: "sql",
  env: "shell",
  sh: "shell",
};

export function inferLanguage(path: string): string {
  const ext = path.split(".").pop()?.toLowerCase() ?? "";
  return EXT_LANG[ext] ?? "plaintext";
}

type EditorInstance = Parameters<NonNullable<ComponentProps<typeof MonacoEditor>["onMount"]>>[0];
type MonacoInstance = Parameters<NonNullable<ComponentProps<typeof MonacoEditor>["beforeMount"]>>[0];

let themesRegistered = false;

function registerFuseMonacoThemes(monaco: MonacoInstance) {
  if (themesRegistered) return;
  themesRegistered = true;
  monaco.editor.defineTheme("fuse-pearl", {
    base: "vs",
    inherit: true,
    rules: [
      { token: "comment", foreground: "3B507D", fontStyle: "italic" },
      { token: "keyword", foreground: "112250", fontStyle: "bold" },
      { token: "type", foreground: "7A5A22" },
      { token: "string", foreground: "145C43" },
      { token: "number", foreground: "3B507D" },
    ],
    colors: {
      "editor.background": "#FCF9F5",
      "editor.foreground": "#112250",
      "editorGutter.background": "#F5F0EA",
      "editorLineNumber.foreground": "#67779B",
      "editorLineNumber.activeForeground": "#3B507D",
      "editor.lineHighlightBackground": "#EAE2D7",
      "editor.selectionBackground": "#E0C58E66",
      "editor.inactiveSelectionBackground": "#E0C58E33",
      "editorCursor.foreground": "#112250",
      "editorIndentGuide.background1": "#EAE2D7",
      "editorIndentGuide.activeBackground1": "#67779B55",
    },
  });
  monaco.editor.defineTheme("fuse-midnight", {
    base: "vs-dark",
    inherit: true,
    rules: [
      { token: "comment", foreground: "B9C3D8", fontStyle: "italic" },
      { token: "keyword", foreground: "E0C58E", fontStyle: "bold" },
      { token: "type", foreground: "F0DCAD" },
      { token: "string", foreground: "5BD19F" },
      { token: "number", foreground: "F0DCAD" },
    ],
    colors: {
      "editor.background": "#0A1533",
      "editor.foreground": "#F5F0EA",
      "editorGutter.background": "#112250",
      "editorLineNumber.foreground": "#67779B",
      "editorLineNumber.activeForeground": "#E0C58E",
      "editor.lineHighlightBackground": "#1C3163",
      "editor.selectionBackground": "#3B507D80",
      "editor.inactiveSelectionBackground": "#3B507D40",
      "editorCursor.foreground": "#F0DCAD",
      "editorIndentGuide.background1": "#1C3163",
      "editorIndentGuide.activeBackground1": "#E0C58E55",
    },
  });
}

export function FileEditor({ value, language, onChange, readOnly, loadingLabel, revealLine, revealKey, fontSize = 13 }: FileEditorProps) {
  const editorRef = useRef<EditorInstance | null>(null);
  const monacoRef = useRef<MonacoInstance | null>(null);
  const [mounted, setMounted] = useState(false);
  const monacoTheme = useMonacoThemeName();

  useEffect(() => {
    monacoRef.current?.editor.setTheme(monacoTheme);
  }, [monacoTheme]);

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor || !revealLine || revealLine < 1) return;
    // Defer one tick so a just-switched file's content is in the model first.
    const id = setTimeout(() => {
      const line = Math.min(revealLine, editor.getModel()?.getLineCount() ?? revealLine);
      editor.revealLineInCenter(line);
      editor.setSelection({ startLineNumber: line, startColumn: 1, endLineNumber: line, endColumn: Number.MAX_SAFE_INTEGER });
      editor.focus();
    }, 0);
    return () => clearTimeout(id);
  }, [revealLine, revealKey, mounted]);

  const monacoProps: ComponentProps<typeof MonacoEditor> = {
    height: "100%",
    language,
    value,
    onChange: readOnly ? undefined : ((v?: string) => onChange?.(v ?? "")) as never,
    options: {
      readOnly: !!readOnly,
      minimap: { enabled: false },
      fontSize,
      scrollBeyondLastLine: false,
      wordWrap: "on",
      renderLineHighlight: "all",
      tabSize: 2,
      automaticLayout: true,
      padding: { top: 8, bottom: 8 },
    },
    theme: monacoTheme,
    beforeMount: (monaco) => {
      monacoRef.current = monaco;
      registerFuseMonacoThemes(monaco);
    },
    onMount: (editor, monaco) => {
      editorRef.current = editor;
      monacoRef.current = monaco;
      monaco.editor.setTheme(monacoTheme);
      setMounted(true);
    },
    loading: <div className="p-4 text-xs text-muted-foreground">{loadingLabel ?? "Loading editor..."}</div>,
  };

  return <MonacoEditor {...monacoProps} />;
}

export function MonacoDiff({
  original,
  modified,
  language,
  onChangeModified,
}: {
  original: string;
  modified: string;
  language?: string;
  onChangeModified?: (value: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const monacoRef = useRef<MonacoInstance | null>(null);
  const [sideBySide, setSideBySide] = useState(true);
  const monacoTheme = useMonacoThemeName();

  useEffect(() => {
    monacoRef.current?.editor.setTheme(monacoTheme);
  }, [monacoTheme]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      setSideBySide(entry.contentRect.width >= 600);
    });
    ro.observe(el);
    setSideBySide(el.clientWidth >= 600);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={containerRef} className="h-full">
      <DiffEditor
        height="100%"
        original={original}
        modified={modified}
        language={language}
        theme={monacoTheme}
        beforeMount={(monaco) => {
          monacoRef.current = monaco;
          registerFuseMonacoThemes(monaco);
        }}
        onMount={(_editor, monaco) => {
          monacoRef.current = monaco;
          monaco.editor.setTheme(monacoTheme);
          if (!onChangeModified) return;
          const modifiedEditor = _editor.getModifiedEditor();
          const sub = modifiedEditor.onDidChangeModelContent(() => {
            onChangeModified(modifiedEditor.getValue());
          });
          return () => sub.dispose();
        }}
        options={{
          readOnly: !onChangeModified,
          minimap: { enabled: false },
          fontSize: 13,
          scrollBeyondLastLine: false,
          renderSideBySide: sideBySide,
          automaticLayout: true,
        }}
      />
    </div>
  );
}
/** Read-only Monaco viewer with syntax highlighting, for result dialogs. */
export function CodeViewer({
  value,
  path,
  height = 320,
  loadingLabel,
}: {
  value: string;
  path: string;
  height?: number | string;
  loadingLabel?: string;
}) {
  return (
    <div style={{ height }} className="overflow-hidden rounded-md border">
      <FileEditor value={value} language={inferLanguage(path)} readOnly loadingLabel={loadingLabel} fontSize={12} />
    </div>
  );
}