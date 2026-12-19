import { afterEach, expect, it, vi } from "vitest";
import { architecturePrompt, defaults, preferenceKey, readPreferences } from "./preferences";

afterEach(()=>vi.unstubAllGlobals());

it("loads validated account preferences without leaking them to another user",()=>{
  vi.stubGlobal("localStorage", {getItem:(key:string)=>key===preferenceKey("one") ?
    JSON.stringify({font:"18",dialect:"sqlite",timeout:"50000",coverage:true,follow:"true",wrap:1}) : null});
  expect(readPreferences("one")).toEqual({...defaults, font:"18",dialect:"sqlite",coverage:true});
  expect(readPreferences("two")).toEqual(defaults);
});

it("recovers from invalid or blocked storage",()=>{
  vi.stubGlobal("localStorage",{getItem:()=>"{bad"});
  expect(readPreferences("one")).toEqual(defaults);
  vi.stubGlobal("localStorage",{getItem:()=>{throw Error("blocked");}});
  expect(readPreferences("one")).toEqual(defaults);
});

it("keeps automatic prompts unchanged and applies saved architecture hints",()=>{
  expect(architecturePrompt("shop",defaults)).toEqual("shop");
  expect(architecturePrompt("shop",{...defaults,deployment:"AWS",architecture:"Serverless"})).toContain("Serverless. Deployment: AWS");
});
