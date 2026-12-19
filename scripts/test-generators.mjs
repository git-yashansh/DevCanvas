// Run with node --env-file=.env scripts/test-generators.mjs --live
// Only Supabase user lookup is stubbed. Live runs use the configured model.
import { build } from "esbuild";
import assert from "node:assert/strict";
import { transform } from "esbuild";
const live = process.argv.includes("--live");
const log = console.log;
console.log = console.warn = console.error = () => {};
const prompt = "A small reading list app where users sign in and track books. React, Node and Postgres. Keep the example concise.";
const cases = {
  "generate-architecture":"architecture", "generate-api-spec":"spec",
  "generate-database-schema":"schema", "generate-documentation":"doc",
  "generate-deployment-plan":"plan", "analyze-security":"analysis",
  "analyze-repository":"analysis", "gemini-chat":"reply"
};
for (const [name,key] of Object.entries(cases)) {
  if(process.env.ONLY && !process.env.ONLY.split(",").includes(name)) continue;
  let handler;
  globalThis.Deno = {env:{get:k=>k==="GITHUB_TOKEN"?undefined:process.env[k]},serve:f=>handler=f};
  const bundle = await build({entryPoints:["supabase/functions/"+name+"/index.ts"],bundle:true,write:false,platform:"node",format:"esm",
    plugins:[{name:"local-auth",setup(b){
      b.onResolve({filter:/^https:\/\/esm.sh\/@supabase/},()=>({path:"auth",namespace:"stub"}));
      b.onLoad({filter:/.*/,namespace:"stub"},()=>({contents:'export const createClient=()=>({auth:{getUser:async()=>({data:{user:{id:"test"}}})}})'}));
    }}]});
  await import("data:text/javascript;base64,"+Buffer.from(bundle.outputFiles[0].contents).toString("base64"));
  const invoke=(body,authorized=true)=>handler(new Request("http://localhost/"+name,{method:"POST",headers:authorized?{Authorization:"Bearer fixture"}:{},body:JSON.stringify(body)}));
  try {
    assert.equal((await invoke({},false)).status,401);
    assert.equal((await invoke({})).status,400);
    if(name==="analyze-repository") assert.equal((await invoke({repoUrl:"https://invalid.example/org/repo"})).status,400);
    if(name==="analyze-repository" && !live){
      const original=globalThis.fetch;
      globalThis.fetch=async url=>{
        const path=new URL(url).pathname;
        if(path.endsWith("/repos/owner/demo")) return Response.json({default_branch:"main",private:false});
        if(path.endsWith("/commits/main")) return Response.json({sha:"abc",commit:{tree:{sha:"def"}}});
        if(path.endsWith("/git/trees/def"))return Response.json({tree:[{type:"blob",path:"README.md"}]});
        return new Response(null,{status:404});
      };
      try {
        const response=await invoke({repoUrl:"owner/demo"});
        const {analysis}=await response.json();
        assert.ok(analysis.partialReason);
        assert.equal(analysis.evidence.ref,"abc");
        assert.equal(analysis.evidence.count,1);
        assert.equal((await invoke({repoUrl:"owner/missing"})).status,400);
      } finally {globalThis.fetch=original;}
    }
    if(!live){log(name,"validation OK");continue;}
    const body=name==="gemini-chat"?{mode:"ui",messages:[{role:"user",content:"Create a polished, accessible React and Tailwind UI for this request: reading list. Use a default-exported component with an explicit React import. Return complete code in one fenced tsx block, followed by brief usage notes."}]}:
      name==="analyze-repository"?{repoUrl:"https://github.com/sindresorhus/is"}:{prompt,dialect:"postgresql"};
    const res=await invoke(body);
    const data=await res.json();
    if(!res.ok){log(name,res.status,data.code);process.exitCode=1;continue;}
    const result=data[key];
    assert.ok(result && Object.keys(result).length);
    if(name==="gemini-chat"){
      const code=result.match(/```[^\n]*\n([\s\S]*?)```/)?.[1];
      assert.ok(code && code.includes("export default"));
      await transform(code,{loader:"tsx"});
    }
    if(name==="analyze-repository"){assert.equal(result.githubMeta.repo,"is");assert.ok(result.files.length);log("Matched files",result.files.length);}
    log(name,"OK",typeof result==="string"?"TSX parsed":Object.keys(result).join(","));
  } catch(e){ log(name,"FAIL",e.name,e.actual?.toString().slice(0,12),e.expected);process.exitCode=1; }
}
