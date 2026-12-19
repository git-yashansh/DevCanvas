import {describe,expect,it} from "vitest";
import {movePath,restoreFile,fileTree,checkTree} from "./workspace";
const files={"src/app.ts":"entry","src/api/users.ts":"users","src2/app.ts":"other","README.md":"docs"};
describe("workspace revisions",()=>{
  it("groups nested files without losing their full paths",()=>{
    const tree=fileTree(Object.keys(files));
    expect(tree.dirs.get("src")?.dirs.get("api")?.files).toEqual(["src/api/users.ts"]);
    expect(tree.files).toEqual(["README.md"]);
  });
  it("moves only descendants and leaves the old snapshot intact",()=>{
    const moved=movePath(files,"src","frontend/src");
    expect(moved["frontend/src/api/users.ts"]).toBe("users");
    expect(moved["src2/app.ts"]).toBe("other");
    expect(files["src/app.ts"]).toBe("entry");
  });
  it.each(["src2","src/child","../unsafe",".git","README.md"])("rejects conflicting or unsafe move to %s",dest=>{
    expect(()=>movePath(files,"src",dest)).toThrow();
  });
  it("restores an empty file without reverting unrelated edits",()=>{
    const draft={...files,"README.md":"changed"};
    expect(restoreFile(draft,{"src/app.ts":""},"src/app.ts")).toEqual({...draft,"src/app.ts":""});
    expect(restoreFile(draft,{},"src/app.ts")).not.toHaveProperty(["src/app.ts"]);
  });
  it("rejects a restore that would shadow a directory",()=>{
    expect(()=>restoreFile(files,{src:"flat"},"src")).toThrow();
    expect(()=>checkTree({"a/b":"nested",a:"flat"})).toThrow();
  });
});
