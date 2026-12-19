import {useEffect,useState} from "react";
import {previewDocument} from "./preview";
import type {Files} from "../studio/files";

export default function AppPreview({files,width,height}:{files:Files;width?:number;height?:number}){
  const [html,setHtml]=useState("");
  const [error,fail]=useState("");
  useEffect(()=>{
    const timer=setTimeout(()=>{
      try{setHtml(previewDocument(files));fail("");}
      catch(e){fail(e instanceof Error?e.message:"Unable to compile your draft.");}
    },300);
    return ()=>clearTimeout(timer);
  },[files]);
  return error?<pre role="alert">{error}</pre>:html?
    <iframe style={{width,height}} sandbox="allow-scripts" referrerPolicy="no-referrer" title="Application preview" srcDoc={html}/>:
    <p role="status">Compiling preview…</p>;
}
