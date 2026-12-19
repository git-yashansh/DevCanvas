import { useMemo } from "react";
import { EditorView } from "@codemirror/view";
import { indentUnit } from "@codemirror/language";
import { EditorState } from "@codemirror/state";
import { useAuth } from "@/lib/auth-context";
import { readPreferences } from "@/lib/preferences";
import CodeMirror from "@uiw/react-codemirror";
import { javascript } from "@codemirror/lang-javascript";
import { sql, PostgreSQL } from "@codemirror/lang-sql";
import { json } from "@codemirror/lang-json";
import { html } from "@codemirror/lang-html";
import { markdown } from "@codemirror/lang-markdown";
function language(path: string) {
  if (path.endsWith(".sql")) return [sql({ dialect: PostgreSQL })];
  if (path.endsWith(".json")) return [json()];
  if (path.endsWith(".md")) return [markdown()];
  if (path.endsWith(".html")) return [html()];
  return [javascript({ jsx: true, typescript: true })];
}

export default function SourceEditor({ path, value, editable, onChange }: {
  path: string; value: string; editable: boolean; onChange: (text: string) => void;
}) {
  const { user } = useAuth();
  const prefs = useMemo(() => readPreferences(user?.id), [user?.id]);
  const extensions = useMemo(() => [...language(path), EditorView.theme({"&": {fontSize:prefs.font+"px"}}),
    EditorState.tabSize.of(Number(prefs.indent)), indentUnit.of(" ".repeat(Number(prefs.indent))),
    ...(prefs.wrap ? [EditorView.lineWrapping] : [])], [path,prefs]);
  const setup = useMemo(() => ({ lineNumbers:prefs.numbers }), [prefs]);
  return <CodeMirror theme="dark" height="48dvh" basicSetup={setup} extensions={extensions} value={value} editable={editable} onChange={onChange} />;
}
