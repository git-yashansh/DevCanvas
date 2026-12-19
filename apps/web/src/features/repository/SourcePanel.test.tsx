import {renderToStaticMarkup} from "react-dom/server";
import {it,expect,vi} from "vitest";
import {connect,inspect} from "./source";
import {SourcePanel} from "./SourcePanel";

vi.mock("@/lib/ai-queue-context",()=>({useAIQueue:()=>({enqueue:vi.fn()})}));
it("links to actual import lines without embedding source bodies in the report",()=>{
  const scan=connect([inspect("app.ts",'const localOnly = 42;\nimport "./lib";'),inspect("lib.ts","export const value=1;")],[]);
  const html=renderToStaticMarkup(<SourcePanel scan={scan} data={{owner:"test",repo:"test",ref:"abc",sample:[]}} link={path=>"/abc/"+path} save={()=>{}}/>);
  expect(html).toContain("/abc/app.ts#L2");
  expect(html).toContain("Ask about this scan");
  expect(JSON.stringify(scan)).not.toContain("localOnly");
});
