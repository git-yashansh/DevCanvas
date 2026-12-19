import { transform } from "sucrase";
import react from "../../../../../node_modules/react/umd/react.production.min.js?raw";
import dom from "../../../../../node_modules/react-dom/umd/react-dom.production.min.js?raw";
import type { Files } from "../studio/files";

function compile(code:string){
  return transform(code,{transforms:["jsx","imports"],jsxRuntime:"classic",production:true}).code;
}
function script(source:string){
  return "<script>"+source.replace(/<\/script/gi,"<\\/script")+"</script>";
}
export function previewDocument(files:Files){
  const app=compile(files["src/App.jsx"]);
  const data=compile(files["src/preview.js"]);
  return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data: blob:; font-src data:; form-action \'none\'; base-uri \'none\'">'+
    '<style>body{margin:0}'+files["src/styles.css"].replace(/<\/style/gi,"<\\/style")+'</style></head><body><div id="root"></div>'+
    script(`function showError(error){const pre=document.createElement("pre");pre.style="white-space:pre-wrap;background:#26151b;color:#fecaca;padding:18px;font:14px monospace";pre.textContent="Preview error · "+String(error);document.body.prepend(pre);}
window.addEventListener("error",e=>showError(e.message));
window.addEventListener("unhandledrejection",e=>showError(e.reason));
document.addEventListener("click",e=>{const a=e.target.closest("a");if(a&&!a.getAttribute("href")?.startsWith("#"))e.preventDefault()});`)+
    script(react)+script(dom)+script(`const require=name=>{if(name==="react")return window.React;throw Error("Unsupported preview dependency: "+name)};
const demo={},ui={};
(function(exports){${data}\n})(demo);
(function(exports){${app}\n})(ui);
ReactDOM.createRoot(document.getElementById("root")).render(React.createElement(ui.default,{api:demo.preview,user:{id:"00000000-0000-4000-8000-000000000001",email:"preview@example.test"},signOut:()=>location.reload()}));`)+
    "</body></html>";
}
