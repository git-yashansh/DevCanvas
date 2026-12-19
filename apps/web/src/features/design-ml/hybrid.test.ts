import { describe, expect, it, vi } from "vitest";
import { counterpart,generateHybrid,guidedPrompt,planFor,projectPrompt } from "./hybrid";
import { buildArchitecture } from "./architecture";
import { buildSchema } from "./schema";
import { checkDesign } from "../../../../../supabase/functions/_shared/design-checks";

describe("Gemini + ML",()=>{
  it("recomputes suggestions for reviewed requirements and respects manual edits",async()=>{
    const plan=await planFor("Booking app with payments and notifications","mysql",{removed:["billing"],added:["messaging"]});
    expect(plan.modules).toContain("booking");
    expect(plan.modules).toContain("messaging");
    expect(plan.modules).not.toContain("billing");
    const prompt=guidedPrompt("Reviewed requirements",plan);
    expect(prompt).toContain("User removed these suggestions: Billing");
    expect(prompt).toContain("mysql");
    expect(prompt).toContain("reservations→users+time_slots");
    expect(prompt).not.toContain("invoices");
  });
  it("supports new domains without forcing template entities",async()=>{
    const brief="A chess game";
    const result=await projectPrompt(brief);
    expect(result.startsWith(brief)).toBe(true);
    expect(result).not.toContain("Possible entities");
    expect(await projectPrompt("x".repeat(50000))).toHaveLength(50000);
    expect(await projectPrompt("short")).toBe("short");
  });
  it("keeps Gemini's custom output and shares only compact structure",async()=>{
    const plan=await planFor("chat rooms","postgresql");
    const architecture=buildArchitecture(plan);
    architecture.services[0].name="Custom web app";
    architecture.summary="not sent";
    const request=vi.fn(async()=>({architecture}));
    const result=await generateHybrid("architecture","brief",plan,"",request);
    expect(result.hybridDesign).toEqual(plan);
    expect(result.localDesign).toBeUndefined();
    expect(counterpart(result)).toContain("Custom web app");
    expect(counterpart(result)).not.toContain("not sent");
    const schema=buildSchema(plan);
    const db=vi.fn(async (_endpoint:string,_prompt:string)=>({schema}));
    await generateHybrid("schema","brief",plan,counterpart(result),db);
    expect(db.mock.calls[0][1]).toContain("Custom web app");
    expect(counterpart(schema)).not.toContain("CREATE TABLE");
  });
  it("regenerates once on dangling foreign keys, rejects repeated invalid output",async()=>{
    const plan=await planFor("booking","sqlite");
    const schema=buildSchema(plan);
    schema.relations[0].to="missing";
    const request=vi.fn(async (_endpoint:string,_prompt:string)=>({schema}));
    await expect(generateHybrid("schema","brief",plan,"",request)).rejects.toThrow("No changes saved");
    expect(request).toHaveBeenCalledTimes(2);
    expect(request.mock.calls[1][1]).toContain("foreign key");
  });
  it("accepts a corrected graph and does not retry transport failures",async()=>{
    const plan=await planFor("inventory","postgresql");
    const architecture=buildArchitecture(plan);
    const request=vi.fn().mockResolvedValueOnce({architecture:{...architecture,connections:[{from:"api",to:"unknown"}]}})
      .mockResolvedValueOnce({architecture});
    expect((await generateHybrid("architecture","brief",plan,"",request)).services).toEqual(architecture.services);
    const fail=vi.fn().mockRejectedValue(Error("401"));
    await expect(generateHybrid("architecture","brief",plan,"",fail)).rejects.toThrow("401");
    expect(fail).toHaveBeenCalledOnce();
  });
  it("checks generated indexes, flows and SQL",async()=>{
    const plan=await planFor("inventory","postgresql");
    expect(checkDesign("schema",{...buildSchema(plan),indexes:[{table:"users",columns:["absent"]}]})).toMatch(/index/);
    expect(checkDesign("schema",{...buildSchema(plan),sql:"CREATE TABLE abc(a int); DROP TABLE users;"})).toMatch(/creation SQL/);
    expect(checkDesign("architecture",{...buildArchitecture(plan),dataFlows:[{steps:["missing"]}]})).toMatch(/steps/);
  });
});
