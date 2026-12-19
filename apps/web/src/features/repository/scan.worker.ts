import {candidates,inspect,connect,type ModuleInfo} from "./source";

async function source(url:string){
  const res=await fetch(url,{credentials:"omit",signal:AbortSignal.timeout(12000),redirect:"error"});
  if(!res.ok||!res.body)throw Error("GitHub HTTP "+res.status);
  const stream=res.body.getReader();
  let length=0,text="";
  const decoder=new TextDecoder();
  while(true){
    const {done,value}=await stream.read();
    if(done)return text+decoder.decode();
    length+=value.length;
    if(length>150000){await stream.cancel();throw Error("over 150 KB");}
    text+=decoder.decode(value,{stream:true});
  }
}

self.onmessage=async ({data})=>{
  const paths=candidates(data.sample);
  const base="https://raw.githubusercontent.com/"+[data.owner,data.repo,data.ref].map(encodeURIComponent).join("/")+"/";
  const files:ModuleInfo[]=[];
  const skipped:string[]=[];
  let next=0;
  async function run(){
    while(next<paths.length){
      const path=paths[next++];
      try{
        const text=await source(base+path.split("/").map(encodeURIComponent).join("/"));
        files.push(inspect(path,text));
      }catch(e){
        skipped.push(path+" — "+(e instanceof SyntaxError?"unsupported syntax":e instanceof Error?e.message:"unavailable"));
      }
      self.postMessage({progress:files.length+skipped.length,total:paths.length});
    }
  }
  await Promise.all([run(),run(),run()]);
  files.sort((a,b)=>b.decisions-a.decisions||a.path.localeCompare(b.path));
  self.postMessage({result:connect(files,skipped)});
};
