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

/** Dark and light editor themes mapped to the Hybrid Forest-Alabaster tokens. */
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
      { token: "comment", foreground: "A3B0A8", fontStyle: "italic" },
      { token: "keyword", foreground: "02D564", fontStyle: "bold" },
      { token: "keyword.operator", foreground: "8DE0B4" },
      { token: "type", foreground: "8DE0B4" },
      { token: "type.identifier", foreground: "8DE0B4" },
      { token: "function", foreground: "5BD19F" },
      { token: "string", foreground: "F2DCAA" },
      { token: "number", foreground: "F2DCAA" },
      { token: "tag", foreground: "2AC66A" },
      { token: "attribute.name", foreground: "8DE0B4" },
      { token: "attribute.value", foreground: "F2DCAA" },
      { token: "delimiter", foreground: "A3B0A8" },
      { token: "regexp", foreground: "FF9BA8" },
    ],
    colors: {
      "editor.background": "#040406",
      "editor.foreground": "#F4F7F5",
      "editorGutter.background": "#040406",
      "editorLineNumber.foreground": "#5E6B64",
      "editorLineNumber.activeForeground": "#2AC66A",
      "editor.lineHighlightBackground": "#16151A",
      "editor.selectionBackground": "#04532B99",
      "editor.inactiveSelectionBackground": "#04532B55",
      "editorCursor.foreground": "#02D564",
      "editorIndentGuide.background1": "#1F2326",
      "editorIndentGuide.activeBackground1": "#5E6B6455",
      "diffEditor.insertedTextBackground": "#02D56426",
      "diffEditor.insertedLineBackground": "#04532B30",
      "diffEditor.removedTextBackground": "#FF9BA826",
      "diffEditor.removedLineBackground": "#B4231826",
    },
  });
  monaco.editor.defineTheme(MONACO_LIGHT, {
    base: "vs",
    inherit: true,
    rules: [
      { token: "comment", foreground: "5E6B64", fontStyle: "italic" },
      { token: "keyword", foreground: "047842", fontStyle: "bold" },
      { token: "keyword.operator", foreground: "0C502D" },
      { token: "type", foreground: "0C502D" },
      { token: "type.identifier", foreground: "0C502D" },
      { token: "function", foreground: "04532B" },
      { token: "string", foreground: "85540C" },
      { token: "number", foreground: "85540C" },
      { token: "tag", foreground: "047842" },
      { token: "attribute.name", foreground: "04532B" },
      { token: "attribute.value", foreground: "85540C" },
      { token: "delimiter", foreground: "45554C" },
      { token: "regexp", foreground: "B42318" },
    ],
    colors: {
      "editor.background": "#FCFEFD",
      "editor.foreground": "#0B140F",
      "editorGutter.background": "#FCFEFD",
      "editorLineNumber.foreground": "#65776E",
      "editorLineNumber.activeForeground": "#047842",
      "editor.lineHighlightBackground": "#EBF3EE",
      "editor.selectionBackground": "#0478422E",
      "editor.inactiveSelectionBackground": "#04784218",
      "editorCursor.foreground": "#047842",
      "editorIndentGuide.background1": "#EBF3EE",
      "editorIndentGuide.activeBackground1": "#65776E55",
      "diffEditor.insertedTextBackground": "#04784222",
      "diffEditor.insertedLineBackground": "#E7F7EE",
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