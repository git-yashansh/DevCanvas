import { mergeBuild, context } from "./generate.ts";
import { editable, scaffold } from "./scaffold.ts";

const project = {name:"Tasks",description:"Organize tasks",architecture:{},database_schema:{sql:"CREATE TABLE tasks(id integer);"},
  api_spec:{},security_report:{},documentation:{},deployment_plan:{}};
const initial = {
  "src/App.jsx": 'import React from "react";export default function App(){return <p>Hello</p>}',
  "src/styles.css":"body{color:red}",
  "src/preview.js":"export async function preview(){return []}",
  "server/routes.js":"export function register(router,pool){}",
  "server/routes.check.js":'import {test} from "node:test";import {register} from "./routes.js";test("register",()=>register({},{}));'
};
function build(changes:Record<string,string>,first=false){
  return mergeBuild(project,first?{"notes.md":"keep"}:{...initial,...scaffold},{answer:"Saved",files:Object.entries(changes).map(([path,content])=>({path,content}))},first);
}
function rejects(changes:Record<string,string>,first=false){
  try{build(changes,first);}catch{return;}
  throw Error("Expected invalid proposal to be rejected");
}

Deno.test("creates download, setup, schema and generated files while preserving existing notes",()=>{
  const {files}=build(initial,true);
  if(files["notes.md"]!=="keep"||!files["database/schema.sql"]||!files["BUILDER.md"]||editable.some(p=>!files[p]))throw Error("Incomplete");
  JSON.parse(files["package.json"]);
});
Deno.test("changes only requested source files",()=>{
  const {paths,files}=build({"src/styles.css":"body{color:blue}"});
  if(paths.length!==1||files["src/App.jsx"]!==initial["src/App.jsx"])throw Error("Unexpected replacement");
});
Deno.test("rejects incomplete or unsafe file changes and invalid syntax",()=>{
  rejects({"src/styles.css":"body{}"},true);
  rejects({"../../package.json":"{}"});
  rejects({"server/index.js":"console.log(1)"});
  rejects({"src/App.jsx":"export default ("});
  rejects({"src/App.jsx":'import React from "react";import x from "external";export default x;'});
  rejects({"src/styles.css":"body{color:red}"});
});
Deno.test("non-application files never enter the source context",()=>{
  const text=context(project,{...initial,"private.txt":"should-not-appear"},"change title",[]);
  if(text.includes("should-not-appear")||!text.includes("CREATE TABLE"))throw Error("Incorrect context");
});
