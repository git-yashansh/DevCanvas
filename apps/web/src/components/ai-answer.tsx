import { memo, useState } from "react";
import { Copy, Check } from "lucide-react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import "./ai-answer.css";

type Node = {type:string;tagName?:string;value?:string;children?:Node[]};
function cleanMarkers(){
  return function walk(node:Node){
    if(node.tagName==="code" || node.tagName==="pre") return;
    if(node.type==="text" && node.value) node.value=node.value.replaceAll("**","");
    node.children?.forEach(walk);
  };
}

export function CopyButton({ text }: { text: string }) {
  const [label, setLabel] = useState("Copy");
  return <button type="button" aria-label={label} title={label} onClick={async () => {
    try { await navigator.clipboard.writeText(text); setLabel("Copied"); }
    catch { setLabel("Copy failed"); }
    setTimeout(() => setLabel("Copy"), 1800);
  }}>{label === "Copied" ? <Check /> : <Copy />}{label === "Copy failed" && label}</button>;
}

export const Answer = memo(function Answer({ text }: { text: string }) {
  return <div className="dc-answer">
    <Markdown skipHtml rehypePlugins={[cleanMarkers]} remarkPlugins={[remarkGfm]} components={{
      img: ({ alt }) => <span>{alt}</span>,
      a: ({ href, children }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>,
      pre: ({ children, node }) => {
        const code = node?.children[0];
        const value = code?.type === "element" ? code.children[0] : null;
        const language = code?.type === "element" ? String(code.properties.className || "code").replace("language-", "") : "code";
        return <div className="dc-code">
          <header>{language}{value?.type === "text" && <CopyButton text={value.value} />}</header>
          <pre>{children}</pre>
        </div>;
      },
    }}>{text}</Markdown>
  </div>;
});

