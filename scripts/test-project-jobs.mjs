// Simulate Supabase writes and internal HTTP calls without modifying a project.
import assert from "node:assert/strict";
import {build} from "esbuild";
let handler, job, failure;
const pending = [], published = [];
const stages = new Map([
  ["generate-architecture","architecture"],["generate-database-schema","schema"],
  ["generate-api-spec","spec"],["analyze-security","analysis"],
  ["generate-documentation","doc"],["generate-deployment-plan","plan"],
]);
globalThis.Deno = {env:{get:()=> "https://fixture.invalid"},serve:f=>handler=f};
globalThis.EdgeRuntime = {waitUntil:p=>pending.push(p)};
globalThis.fixture = {
  auth:{getUser:async()=>({data:{user:{id:"owner"}}})},
  from(table){
    return {
      select(){return this},eq(){return this},order(){return this},limit(){return this},
      insert(row){job={...row,id:"job",status:"running",stage:0,attempt:"first",attempts:1};return this},
      update(row){Object.assign(job,row);return this},
      single(){return {data:table==="projects"?{id:"project"}:{...job}}},
    };
  },
  rpc(name,args){
    assert.equal(name,"publish_generation_stage");
    assert.equal(args.position_index,job.stage);
    assert.equal(args.token,job.attempt);
    published.push(args.artifact.endpoint);
    if(++job.stage===6)job.status="completed";
    return {data:true};
  },
};
function request(body){
  return handler(new Request("https://fixture.invalid",{method:"POST",body:JSON.stringify(body)}));
}
globalThis.fetch = async (url,options)=>{
  const endpoint=url.split("/").pop();
  if(endpoint==="project-jobs")return request(JSON.parse(options.body));
  if(endpoint===failure)return new Response(null,{status:503});
  return Response.json({[stages.get(endpoint)]:{endpoint}});
};
const bundle=await build({entryPoints:["supabase/functions/project-jobs/index.ts"],bundle:true,write:false,format:"esm",
  plugins:[{name:"fixture",setup(b){
    b.onResolve({filter:/^https:\/\/esm.sh\/@supabase/},()=>({path:"db",namespace:"fixture"}));
    b.onLoad({filter:/.*/,namespace:"fixture"},()=>({contents:"export const createClient=()=>globalThis.fixture"}));
  }}]});
await import("data:text/javascript;base64,"+Buffer.from(bundle.outputFiles[0].contents).toString("base64"));
async function run(body){
  assert.equal((await request(body)).status,202);
  while(pending.length)await pending.shift();
}
failure="generate-api-spec";
await run({action:"start",projectId:"project",prompt:"Reading list for a library"});
assert.equal(job.status,"failed");
assert.equal(job.stage,2);
failure=null;
await run({action:"retry",id:"job"});
assert.equal(job.status,"completed");
assert.deepEqual(published,[...stages.keys()]);
console.log("All six stages passed, including retry after a simulated API generator failure.");
