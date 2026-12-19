import {useState,type ReactNode} from "react";
import {ChevronRight,ChevronDown,Folder,FileCode2,FileText,Braces,Plus,Pencil,X} from "lucide-react";
import {fileTree} from "./workspace";
import type {Files} from "./files";

type Props={paths:string[];path:string;filter:string;files:Files;base:Files;open:(name:string)=>void;add:(folder:string)=>void;move:(name:string)=>void};
export function Explorer({paths,path,filter,files,base,open,add,move}:Props){
  const [closed,set]=useState<string[]>([]);
  function render(node:ReturnType<typeof fileTree>,prefix:string):ReactNode{
    return <>
      {[...node.dirs].map(([dir,child])=>{
        const name=prefix+dir;
        const expanded=!!filter||!closed.includes(name);
        return <div key={name}>
          <div className="ws-dir">
            <button aria-expanded={expanded} onClick={()=>set(expanded?[...closed,name]:closed.filter(n=>n!==name))}>
              {expanded?<ChevronDown/>:<ChevronRight/>}<Folder/><span>{dir}</span>
            </button>
            <button title={"Add file in "+name} aria-label={"Add file in "+name} onClick={()=>{set(closed.filter(n=>n!==name));add(name+"/");}}><Plus/></button>
            <button title={"Move folder "+name} aria-label={"Move folder "+name} onClick={()=>move(name)}><Pencil/></button>
          </div>
          {expanded&&<div className="ws-children">{render(child,name+"/")}</div>}
        </div>;
      })}
      {node.files.map(name=>{
        const Icon=name.endsWith(".json")?Braces:name.endsWith(".md")?FileText:FileCode2;
        return <button className="ws-leaf" key={name} title={name} aria-pressed={name===path} onClick={()=>open(name)}>
          <Icon/><span>{name.slice(prefix.length)}</span>{base[name]!==files[name]&&<i aria-label="Modified"/>}
        </button>;
      })}
    </>;
  }
  return <div className="ws-tree">{render(fileTree(paths),"")}</div>;
}

export function FileTabs({tabs,path,files,base,open,close}:{tabs:string[];path:string;files:Files;base:Files;open:(name:string)=>void;close:(name:string)=>void}){
  return <div className="ws-tabs" aria-label="Open files">
    {tabs.map(name=><div key={name}>
      <button title={name} aria-pressed={name===path} onClick={()=>open(name)}>{name.split("/").at(-1)}{base[name]!==files[name]&&<i aria-label="Modified"/>}</button>
      <button title={"Close "+name} aria-label={"Close "+name} onClick={()=>close(name)}><X/></button>
    </div>)}
  </div>;
}
