"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import type { ComponentProps } from "react";
import { loader } from "@monaco-editor/react";
import { useResolvedWorkspaceSurface } from "@/components/workspace-surface-provider";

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

/** Dark and light editor themes mapped to Starlight Cobalt & Porcelain Citadel tokens. */
const MONACO_DARK = "fuse-studio-dark";
const MONACO_LIGHT = "fuse-studio-light";
let themeRegistered = false;

function registerFuseMonacoTheme(monaco: MonacoInstance) {
  if (themeRegistered) return;
  themeRegistered = true;
  monaco.editor.defineTheme(MONACO_DARK, {
    base: "vs-dark",
    inherit: true,
    rules: [
      { token: "comment", foreground: "9FB3D4", fontStyle: "italic" },
      { token: "keyword", foreground: "6AA8FF", fontStyle: "bold" },
      { token: "keyword.operator", foreground: "93C0FF" },
      { token: "type", foreground: "93C0FF" },
      { token: "type.identifier", foreground: "93C0FF" },
      { token: "function", foreground: "C9DCF8" },
      { token: "string", foreground: "F2DCAA" },
      { token: "number", foreground: "F2DCAA" },
      { token: "tag", foreground: "6AA8FF" },
      { token: "attribute.name", foreground: "93C0FF" },
      { token: "attribute.value", foreground: "F2DCAA" },
      { token: "delimiter", foreground: "9FB3D4" },
      { token: "regexp", foreground: "FF9BA8" },
    ],
    colors: {
      "editor.background": "#091122",
      "editor.foreground": "#F4F7FC",
      "editorGutter.background": "#091122",
      "editorLineNumber.foreground": "#5A76A3",
      "editorLineNumber.activeForeground": "#6AA8FF",
      "editor.lineHighlightBackground": "#111C33",
      "editor.selectionBackground": "#1D4ED888",
      "editor.inactiveSelectionBackground": "#1D4ED844",
      "editorCursor.foreground": "#6AA8FF",
      "editorIndentGuide.background1": "#1A2947",
      "editorIndentGuide.activeBackground1": "#5A76A355",
      "diffEditor.insertedTextBackground": "#5BD19F24",
      "diffEditor.insertedLineBackground": "#14634830",
      "diffEditor.removedTextBackground": "#FF9BA826",
      "diffEditor.removedLineBackground": "#B4231826",
    },
  });
  monaco.editor.defineTheme(MONACO_LIGHT, {
    base: "vs",
    inherit: true,
    rules: [
      { token: "comment", foreground: "5A76A3", fontStyle: "italic" },
      { token: "keyword", foreground: "1D4ED8", fontStyle: "bold" },
      { token: "keyword.operator", foreground: "163A82" },
      { token: "type", foreground: "163A82" },
      { token: "type.identifier", foreground: "163A82" },
      { token: "function", foreground: "1E40AF" },
      { token: "string", foreground: "85540C" },
      { token: "number", foreground: "85540C" },
      { token: "tag", foreground: "1D4ED8" },
      { token: "attribute.name", foreground: "163A82" },
      { token: "attribute.value", foreground: "85540C" },
      { token: "delimiter", foreground: "3D5478" },
      { token: "regexp", foreground: "B42318" },
    ],
    colors: {
      "editor.background": "#FCFDFF",
      "editor.foreground": "#12284C",
      "editorGutter.background": "#FCFDFF",
      "editorLineNumber.foreground": "#5A76A3",
      "editorLineNumber.activeForeground": "#1D4ED8",
      "editor.lineHighlightBackground": "#E4EEFC",
      "editor.selectionBackground": "#1D4ED826",
      "editor.inactiveSelectionBackground": "#1D4ED814",
      "editorCursor.foreground": "#1D4ED8",
      "editorIndentGuide.background1": "#E4EEFC",
      "editorIndentGuide.activeBackground1": "#5A76A355",
      "diffEditor.insertedTextBackground": "#14634822",
      "diffEditor.insertedLineBackground": "#E6F6EF",
      "diffEditor.removedTextBackground": "#B4231820",
      "diffEditor.removedLineBackground": "#FDECEB",
    },
  });
}

export function FileEditor({ value, language, onChange, readOnly, loadingLabel, revealLine, revealKey, fontSize = 13 }: FileEditorProps) {
  const editorRef = useRef<EditorInstance | null>(null);
  const monacoRef = useRef<MonacoInstance | null>(null);
  const [mounted, setMounted] = useState(false);
  const surface = useResolvedWorkspaceSurface();
  const monacoTheme = surface === "light" ? MONACO_LIGHT : MONACO_DARK;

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
      registerFuseMonacoTheme(monaco);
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
  const surface = useResolvedWorkspaceSurface();
  const monacoTheme = surface === "light" ? MONACO_LIGHT : MONACO_DARK;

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
          registerFuseMonacoTheme(monaco);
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