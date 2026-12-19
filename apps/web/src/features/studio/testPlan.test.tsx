import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { generateTest, defaultKind } from "./testPlan";
import { collectCases, coverageSummary, decodeRun, encodeRun } from "./testReport";
import { RunSummary } from "./TestLibrary";

const files = { "src/value.ts": "export const value = 1", "tests/src/value.ts.unit.test.ts": "saved" };
const block = (text: string) => "```ts\n" + text + "\n```";
const code = 'import {test,expect} from "vitest"; import {value} from "../../src/value"; test("value",()=>expect(value).toBe(1))';

it("keeps old tests and limits context to requested modules", async () => {
  const ask = vi.fn(async (_prompt:string) => block(code));
  const draft = await generateTest(files, "src/value.ts", "Unit", "", "", ask);
  expect(draft.output).toBe("tests/src/value.ts.unit-2.test.ts");
  expect(ask.mock.calls[0][0]).not.toContain("saved");
  expect(ask.mock.calls[0][0]).toContain("../../src/value.ts");
});

it("routes contracts and browser tests to different frameworks", async () => {
  expect(defaultKind("schema.json")).toBe("Contract");
  expect(defaultKind("page.jsx")).toBe("Browser");
  const draft = await generateTest({"page.jsx":"export default <div/>"}, "page.jsx", "Browser","","",
    async () => block('import {test,expect} from "@playwright/test"; test("screen",async ({page})=>await expect(page).toHaveTitle("Home"))'));
  expect(draft.output).toMatch(/\.spec\.ts$/);
});

it("blocks secrets and incomplete generation requests before contacting AI", async () => {
  const ask = vi.fn();
  await expect(generateTest(files,"src/value.ts","Regression","","",ask)).rejects.toThrow("Describe");
  await expect(generateTest(files,"src/value.ts","Integration","","src/value.ts",ask)).rejects.toThrow("second");
  await expect(generateTest({"a.json":"{"},"a.json","Contract","","",ask)).rejects.toThrow("JSON syntax");
  await expect(generateTest({"a.ts":'const password="sensitive"'},"a.ts","Unit","","",ask)).rejects.toThrow("secrets");
  expect(ask).not.toHaveBeenCalled();
});

it.each([code.replace("test(", "test.only("), code.replace("../../src/value","other"), code+"(", "no tests"])("rejects unusable test draft %#",async bad => {
  await expect(generateTest(files,"src/value.ts","Unit","","",async () => block(bad))).rejects.toThrow();
});

it("distinguishes nested files and puts failures first", () => {
  const cases = collectCases([{name:"/app/src/a.test.ts",assertionResults:[
    {fullName:"first",status:"passed"}, {fullName:"last",status:"failed",failureMessages:["mismatch"]}]}],["a.test.ts","src/a.test.ts"]);
  expect(cases[0]).toMatchObject({path:"src/a.test.ts",failure:"mismatch"});
  expect(() => collectCases([{name:"other.test.ts"}],["a.test.ts"])).toThrow();
});

it("round trips bounded results and keeps legacy logs readable", () => {
  const data = encodeRun("x".repeat(35000)+"end",{selected:["a.test.ts"],
    cases:Array(200).fill({name:"test",status:"failed",failure:"x".repeat(900)})});
  expect(data.length).toBeLessThanOrEqual(24000);
  expect(decodeRun(data).details?.omitted).toBe(true);
  expect(decodeRun(data).logs.endsWith("end")).toBe(true);
  expect(decodeRun("old logs").logs).toBe("old logs");
});

it("displays actual pass rate and separates missing coverage from zero", () => {
  const coverage = coverageSummary('{"total":{"lines":{"total":3,"pct":0},"branches":{"total":0,"pct":100}}}');
  expect(coverage.lines).toBe(0);
  expect(coverage.branches).toBeNull();
  const html = renderToStaticMarkup(<RunSummary run={{revision:2,status:"failed",framework:"vitest-selected",
    total_tests:4,passed_tests:2,failed_tests:1,logs:encodeRun("",{coverage,cases:[],selected:[]})}}/>);
  expect(html).toContain("Selected files");
  expect(html).toContain("50% passed");
  expect(html).toContain("Skipped / todo");
  expect(html).toContain("0%");
});
