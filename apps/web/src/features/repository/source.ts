import { parse } from "@babel/parser";
import type { Node } from "@babel/types";

export type ModuleInfo = {
  path:string; lines:number; functions:number; decisions:number;
  imports:{source:string;line:number;target?:string}[];
};
export type Scan = {files:ModuleInfo[]; skipped:string[]; cycles:string[][]};
const extensions=[".js",".jsx",".ts",".tsx",".mjs",".mts",".cjs",".cts"];

export function candidates(paths:string[]){
  return [...new Set(paths)].filter(p=>/\.[cm]?[jt]sx?$/.test(p)
    && !/(^|\/)(node_modules|dist|build|vendor|coverage|generated)\/|\.min\.js$|\.d\.ts$|\.(test|spec)\.[jt]sx?$/.test(p)
    && !p.split("/").some(segment=>!segment||segment==="."||segment===".."))
    .sort((a,b)=>priority(b)-priority(a)).slice(0,24);
}
function priority(p:string){
  return Number(/(^|\/)(main|app|index|server)\./i.test(p))*3+Number(/^(src|lib)\//.test(p));
}
export function inspect(path:string,code:string):ModuleInfo {
  const ast=parse(code,{sourceType:"unambiguous",plugins:[
    ...(/\.([mc]?ts|tsx)$/.test(path)?["typescript" as const]:[]),
    ...(/\.[jt]sx?$/.test(path)&&!path.endsWith("ts")?["jsx" as const]:[])
  ]});
  const info:ModuleInfo={path,lines:code?code.split(/\r\n|\r|\n/).length-Number(/[\r\n]$/.test(code)):0,functions:0,decisions:0,imports:[]};
  const stack:Node[]=[ast.program];
  while(stack.length){
    const node=stack.pop()!;
    if(/^(FunctionDeclaration|FunctionExpression|ArrowFunctionExpression|ObjectMethod|ClassMethod|ClassPrivateMethod)$/.test(node.type))info.functions++;
    if(/^(IfStatement|ConditionalExpression|WhileStatement|DoWhileStatement|ForStatement|ForOfStatement|ForInStatement|CatchClause|LogicalExpression)$/.test(node.type)
      || (node.type==="SwitchCase" && node.test))info.decisions++;
    if((node.type==="ImportDeclaration" && node.importKind!=="type" &&
      (!node.specifiers.length||node.specifiers.some(s=>s.type!=="ImportSpecifier"||s.importKind!=="type"))) ||
      (node.type==="ExportNamedDeclaration"&&node.exportKind!=="type"&&node.specifiers.some(s=>s.type!=="ExportSpecifier"||s.exportKind!=="type")) ||
      (node.type==="ExportAllDeclaration"&&node.exportKind!=="type")){
      if(node.source)info.imports.push({source:node.source.value,line:node.loc?.start.line??1});
    }
    for(const value of Object.values(node)){
      for(const child of Array.isArray(value)?value:[value]){
        if(child && typeof child.type==="string")stack.push(child);
      }
    }
  }
  return info;
}

function resolve(path:string,source:string,paths:Set<string>){
  if(!/^\.\.?\//.test(source))return;
  const parts=path.split("/").slice(0,-1);
  for(const segment of source.split("/")){
    if(segment===".."){ if(!parts.length)return; parts.pop(); }
    else if(segment&&segment!==".")parts.push(segment);
  }
  const base=parts.join("/");
  if(paths.has(base))return base;
  const options=extensions.flatMap(ext=>[base+ext,base+"/index"+ext]);
  if(base.endsWith(".js"))options.push(base.slice(0,-3)+".ts",base.slice(0,-3)+".tsx");
  const found=options.filter(p=>paths.has(p));
  if(found.length===1)return found[0];
}

export function connect(files:ModuleInfo[],skipped:string[]):Scan{
  const paths=new Set(files.map(f=>f.path));
  for(const file of files)for(const edge of file.imports)edge.target=resolve(file.path,edge.source,paths);
  const cycles:string[][]=[];
  const visited=new Set<string>();
  const chain:string[]=[];
  function visit(path:string){
    const start=chain.indexOf(path);
    if(start>=0){cycles.push([...chain.slice(start),path]);return;}
    if(visited.has(path))return;
    visited.add(path);
    chain.push(path);
    const file=files.find(f=>f.path===path)!;
    for(const target of new Set(file.imports.map(e=>e.target)))if(target)visit(target);
    chain.pop();
  }
  paths.forEach(visit);
  return {files,skipped,cycles};
}
