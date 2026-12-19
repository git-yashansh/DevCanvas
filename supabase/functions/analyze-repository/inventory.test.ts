import { it, expect } from "vitest";
import { inventory, packageDetails } from "./inventory";

it("counts blobs and preserves evidence beyond the first 200 paths",()=>{
  const files = [...Array.from({length:300},(_,i)=>"assets/"+i),"app/main.ts","packages/a/package.json",".github/workflows/ci.yml","tests/test_main.py","src/a.spec.ts"];
  const result=inventory([...files.map(path=>({path,type:"blob"})),{path:"src",type:"tree"}],false);
  expect(result.count).toBe(305);
  expect(result.sample).toHaveLength(200);
  expect(result.sample).toContain("app/main.ts");
  expect(result.sample).toContain(".github/workflows/ci.yml");
  expect(result.checks.find(c=>c.label==="Test files")?.count).toBe(2);
  expect(result.folders[0]).toEqual(["assets/",300]);
});
it("distinguishes partial trees and missing manifests",()=>{
  expect(inventory([],true).partial).toBe(true);
  expect(packageDetails(null)).toBeNull();
});
it("keeps dependency ranges and only exposes script names",()=>{
  const result=packageDetails({dependencies:{react:"^18",unknown:null},scripts:{build:"vite build"}});
  expect(result?.dependencies).toEqual([["react","^18"]]);
  expect(result?.scripts).toEqual(["build"]);
});
