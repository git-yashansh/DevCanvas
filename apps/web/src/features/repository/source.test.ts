import {it,expect} from "vitest";
import {candidates,connect,inspect} from "./source";

it("finds a TSX cycle through an index file and a re-export",()=>{
  const app=inspect("src/app.tsx", 'import type {A} from "./types";\nimport {UI} from "./ui";\nexport function App(){return <UI/>}');
  const ui=inspect("src/ui/index.ts",'export {App as UI} from "../app";');
  const scan=connect([app,ui],[]);
  expect(scan.cycles).toEqual([[app.path,ui.path,app.path]]);
  expect(app.imports).toEqual([{source:"./ui",target:ui.path,line:2}]);
  expect(app.functions).toBe(1);
});
it("ignores strings, comments, deferred imports and type-only exports",()=>{
  const f=inspect("a.ts",'// import x from "b"\nconst s="if (x)"; export type {A} from "./b"; import("./c"); const f = (a:boolean)=> a ? 1 : 0;');
  expect(f.imports).toHaveLength(0);
  expect(f.decisions).toBe(1);
  expect(f.functions).toBe(1);
});
it("leaves ambiguous paths and packages unlinked",()=>{
  const f=inspect("a.js",'import "./x"; import "react";');
  const scan=connect([f,inspect("x.js",""),inspect("x.ts","")],[]);
  expect(f.imports.every(e=>!e.target)).toBe(true);
  expect(scan.cycles).toEqual([]);
});
it("bounds source requests and excludes builds, tests and parent paths",()=>{
  expect(candidates(["../bad.ts","dist/app.js","a.test.ts","app.d.ts","app.ts"])).toEqual(["app.ts"]);
  expect(candidates(Array.from({length:60},(_,i)=>i+".js"))).toHaveLength(24);
});
