import { expect, it } from "vitest";
import { diffFiles, environment, validPath } from "./files";
import { destructiveWarnings, migrationDiff } from "./migrationDiffEngine";

it.each(["DROP /* comment */ TABLE users", "alter TABLE x DROP COLUMN y", "TRUNCATE x", "ALTER TABLE x ALTER COLUMN y TYPE integer"])("flags %s", sql => {
  expect(destructiveWarnings(sql).length).toBeGreaterThan(0);
});
it("ignores commented SQL", () => {
  expect(destructiveWarnings("-- DROP TABLE t\nCREATE TABLE x(id int)")).toEqual([]);
});
it("distinguishes local changes, remote additions, deletions and concurrent edits", () => {
  expect(diffFiles({a:"old",b:"old",c:"c"}, {a:"ours",c:"c"}, {a:"theirs",b:"old",c:"c",d:"new"})
    .map(({path,status}) => [path,status])).toEqual([["a","conflict"],["b","ahead"],["d","behind"]]);
});
it("flags sensitive paths and populated environment templates", () => {
  expect(["../x",".env.local","src/.git/config","__proto__/x"].some(validPath)).toBe(false);
  expect(environment({"a.ts":"process.env.X + import.meta.env.VITE_A",".env.example":"TOKEN=value"}))
    .toEqual({template:"VITE_A=\nX=", warnings:[".env.example"]});
});
it("builds an inverse for a column addition", () => {
  const schema = (names:string[]) => ({tables:[{name:"posts",columns:names.map(name => ({name,type:"text",nullable:true}))}]}) as unknown as Parameters<typeof migrationDiff>[1];
  const diff = migrationDiff(schema(["title"]),schema(["title","body"]));
  expect(diff.up).toContain('ADD COLUMN "body" text');
  expect(diff.down).toContain('DROP COLUMN "body"');
  expect(diff.rollbackWarnings).toHaveLength(1);
});
