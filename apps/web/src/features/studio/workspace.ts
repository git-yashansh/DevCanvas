import {validPath,type Files} from "./files";

export function checkTree(files:Files){
  const paths=new Set(Object.keys(files));
  for(const path of paths){
    if(!validPath(path)||typeof files[path]!=="string")throw Error("Invalid or sensitive file: "+path);
    for(let i=path.indexOf("/");i>=0;i=path.indexOf("/",i+1)){
      if(paths.has(path.slice(0,i)))throw Error("A file already occupies a folder in "+path);
    }
  }
}

export function movePath(files:Files,from:string,to:string){
  if(!validPath(to)||to.startsWith(from+"/"))throw Error("Choose a valid destination outside the original path.");
  const result:Files={};
  let found=false;
  for(const [path,value] of Object.entries(files)){
    const match=path===from||path.startsWith(from+"/");
    found ||= match;
    const name=match?to+path.slice(from.length):path;
    if(Object.hasOwn(result,name))throw Error("Destination already exists: "+name);
    result[name]=value;
  }
  if(!found)throw Error("Original path no longer exists.");
  checkTree(result);
  return result;
}

export function restoreFile(files:Files,snapshot:Files,name:string){
  const updated={...files};
  if(Object.hasOwn(snapshot,name))updated[name]=snapshot[name];
  else delete updated[name];
  checkTree(updated);
  return updated;
}

export function fileTree(paths:string[]){
  type Folder={dirs:Map<string,Folder>;files:string[]};
  const root:Folder={dirs:new Map(),files:[]};
  for(const path of paths){
    const parts=path.split("/");
    let node=root;
    for(const dir of parts.slice(0,-1)){
      if(!node.dirs.has(dir))node.dirs.set(dir,{dirs:new Map(),files:[]});
      node=node.dirs.get(dir)!;
    }
    node.files.push(path);
  }
  return root;
}
