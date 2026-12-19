import { describe, expect, it } from "vitest";
import { predict } from "./predict";
import { buildArchitecture } from "./architecture";
import { buildSchema,renderSql } from "./schema";
import { moduleKeys, type LocalDesign } from "./modules";
import { validate } from "@/components/project/design-model";

describe("local neural design",()=>{
  it("combines modules with the exported weights",()=>{
    expect(predict("An e-commerce marketplace with search, payments, and inventory management")).toEqual(["commerce","inventory","billing"]);
    expect(predict("A multi-tenant SaaS with organizations, members, roles, and billing")).toEqual(["billing","teams"]);
    expect(predict("a calculator")).toEqual([]);
    expect(predict("")).toEqual([]);
  });
  for (const modules of [...moduleKeys.map(k=>[k]), [...moduleKeys].reverse()]) {
    it("builds valid references for "+modules.join(", "),()=>{
      const plan:LocalDesign = {version:1,modules,dialect:"postgresql"};
      const architecture = buildArchitecture(plan);
      validate("architecture",architecture);
      for (const flow of architecture.dataFlows) {
        flow.steps.slice(1).forEach((to,i)=>expect(architecture.connections.some(c=>c.from===flow.steps[i] && c.to===to)).toBe(true));
      }
      const schema = buildSchema(plan);
      expect(validate("database_schema",schema).sql).toEqual(schema.sql);
      for (const r of schema.relations) {
        expect(schema.tables.findIndex(t=>t.id===r.to)).toBeLessThan(schema.tables.findIndex(t=>t.id===r.from));
      }
      expect(architecture.localDesign).toEqual(schema.localDesign);
    });
  }
  it("preserves the selected SQL dialect and rejects unsafe edits",()=>{
    const schema=buildSchema({version:1,modules:["billing","commerce"],dialect:"mysql"});
    expect(schema.sql).toContain("REFERENCES `orders`");
    expect(renderSql(schema,"sqlite")).toContain('REFERENCES "orders"');
    schema.tables[0].columns[0].type="integer); DROP TABLE users; --";
    expect(()=>validate("database_schema",schema)).toThrow("Unsupported");
  });
});
