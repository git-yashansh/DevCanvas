import { useId } from "react";
import { Braces, FileCode2, GitBranch, MessagesSquare, PanelsTopLeft, Rocket, ShieldCheck } from "lucide-react";

const symbols = {
  api: Braces, docs: FileCode2, chat: MessagesSquare, ui: PanelsTopLeft,
  security: ShieldCheck, deploy: Rocket, repo: GitBranch,
};

export type ToolArtKind = "layers" | "data" | keyof typeof symbols;

export function ToolArt({ kind }: { kind: ToolArtKind }) {
  const id = useId();
  const url = (name: string) => `url(#${id}-${name})`;
  const Symbol = kind === "layers" || kind === "data" ? null : symbols[kind];

  return (
    <svg className="dc-tool-art" viewBox="0 0 320 190" aria-hidden="true" fill="none">
      <defs>
        <linearGradient id={id + "-face"} x1="0" x2=".9" y1="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".83" />
          <stop offset=".48" stopColor="currentColor" stopOpacity=".25" />
          <stop offset="1" stopColor="currentColor" stopOpacity=".65" />
        </linearGradient>
        <linearGradient id={id + "-edge"}>
          <stop stopColor="currentColor" stopOpacity=".85" />
          <stop offset=".08" stopColor="currentColor" stopOpacity=".25" />
          <stop offset=".44" stopColor="currentColor" stopOpacity=".05" />
          <stop offset=".65" stopColor="currentColor" stopOpacity=".38" />
          <stop offset=".95" stopColor="currentColor" stopOpacity=".12" />
          <stop offset="1" stopColor="currentColor" />
        </linearGradient>
        <linearGradient id={id + "-rim"} x1=".2" y1="0" x2=".7" y2="1">
          <stop stopColor="#fff" />
          <stop offset=".44" stopColor="currentColor" />
          <stop offset=".83" stopColor="currentColor" />
          <stop offset="1" stopColor="#fff" />
        </linearGradient>
        <pattern id={id + "-mesh"} width="24" height="12" patternUnits="userSpaceOnUse">
          <path d="M0 0 24 12M0 12 24 0" stroke="currentColor" strokeWidth=".55" />
        </pattern>
      </defs>
      <g stroke="currentColor" strokeWidth=".8" opacity=".45">
        <path strokeDasharray="3 5" d="M160 4V186M34 95H286" />
        <path d="M47 47h10m-5-5v10m211 91h10m-5-5v10M47 143h10m-5-5v10M263 47h10m-5-5v10"/>
      </g>
      {kind === "layers" && (
        <>
          <path d="M15 60l234 117M305 60 71 177M15 130 249 13M305 130 71 13" stroke="currentColor" opacity=".34" strokeDasharray="3 4" />
          {[2, 1, 0].map(i => (
            <g key={i} transform={`translate(0 ${i * 24})`} strokeLinejoin="round">
              <path d="M89 69v6q0 3 5 6l59 30q7 3 14 0l59-30q5-3 5-6v-6L160 38Z" fill="#0d1020" />
              <path d="M89 69v6q0 3 5 6l59 30q7 3 14 0l59-30q5-3 5-6v-6L160 38Z" fill={url("edge")} stroke="currentColor" />
              <path d="M93 64 153 34Q160 31 167 34L227 64Q235 68 227 73L167 103Q160 106 153 103L93 73Q85 68 93 64Z" fill="#101728"/>
              <path d="M93 64 153 34Q160 31 167 34L227 64Q235 68 227 73L167 103Q160 106 153 103L93 73Q85 68 93 64Z" fill={url("face")} stroke={url("rim")} strokeWidth="1.4" />
              <path d="M95 68 160 36 225 68 160 101Z" fill={url("mesh")} opacity=".8"/>
            </g>
          ))}
          <path d="M137 68 160 56 183 68 160 80Z" fill="currentColor" stroke="white" />
          <path d="M145 68 160 60 175 68 160 76Z" fill="white"/>
        </>
      )}
      {kind === "data" && (
        <>
          <ellipse cx="160" cy="133" rx="88" ry="33" stroke="currentColor" strokeDasharray="3 5" opacity=".54"/>
          <path d="M80 133V59M240 133V59" stroke="currentColor" strokeDasharray="2 5" opacity=".45" />
          {[2, 1, 0].map(i => (
            <g key={i} transform={`translate(0 ${i * 30})`}>
              <path d="M101 54v23a59 21 0 0 0 118 0V54Z" fill="#121126"/>
              <path d="M101 54v23a59 21 0 0 0 118 0V54Z" fill={url("edge")} stroke="currentColor"/>
              <ellipse cx="160" cy="54" rx="59" ry="21" fill="#14152a"/>
              <ellipse cx="160" cy="54" rx="59" ry="21" fill={url("face")} stroke={url("rim")} strokeWidth="1.4"/>
              <ellipse cx="160" cy="54" rx="46" ry="15" stroke="currentColor"/>
              <ellipse cx="160" cy="54" rx="34" ry="10" stroke="currentColor" opacity=".6"/>
              <circle cx="196" cy="82" r="2" fill="white" />
              <circle cx="204" cy="79" r="2" fill="currentColor"/>
              <path d="M115 77v6m4-4v6m4-4v6m4-5v6m4-5v6" stroke="currentColor"/>
            </g>
          ))}
        </>
      )}
      {Symbol && (
        <g stroke="currentColor">
          <g opacity=".72">
            <path d="M115 74H83L62 53H8M115 116H86L65 137H12M205 74H235L256 53H309M205 116H235L256 137H309M40 95H280"/>
            <path d="M118 67H92L66 41H29M202 123H225L251 149H294" strokeDasharray="3 4"/>
            {[54, 266].map(x => <g key={x}><circle cx={x} cy="95" r="5" fill="#101821"/><circle cx={x} cy="95" r="1.6" fill="white"/></g>)}
          </g>
          <rect x="99" y="34" width="122" height="122" rx="36" strokeDasharray="2 5" opacity=".65"/>
          <rect x="108" y="47" width="104" height="104" rx="27" fill={url("edge")}/>
          <rect x="108" y="41" width="104" height="104" rx="27" fill="#0b121e"/>
          <rect x="108" y="41" width="104" height="104" rx="27" fill={url("face")} stroke={url("rim")} strokeWidth="1.4"/>
          <rect x="115" y="48" width="90" height="90" rx="21" strokeOpacity=".6"/>
          <Symbol x="131" y="64" size="58" strokeWidth="1.4" color="#fff"/>
          <circle cx="83" cy="74" r="2.6" fill="white"/><circle cx="235" cy="116" r="2.6" fill="white"/>
        </g>
      )}
    </svg>
  );
}
