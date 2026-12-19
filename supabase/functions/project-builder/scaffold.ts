export const editable = ["src/App.jsx","src/styles.css","src/preview.js","server/routes.js","server/routes.check.js"];
export const stages = ["architecture","database_schema","api_spec","security_report","documentation","deployment_plan"] as const;
export type Files=Record<string,string>;
export const scaffold: Files = {
  "package.json": JSON.stringify({
    name:"devcanvas-app",version:"1.0.0",type:"module",private:true,engines:{node:">=22.14"},
    scripts:{dev:"vite",build:"vite build",start:"node --env-file-if-exists=.env server/index.js",test:"node --test server/routes.check.js"},
    dependencies:{react:"^18.3.1","react-dom":"^18.3.1",express:"^5.1.0",pg:"^8.16.0",helmet:"^8.1.0","express-rate-limit":"^8.0.0","@supabase/supabase-js":"^2.49.0"},
    devDependencies:{vite:"^6.4.1"}
  },null,2),
  ".gitignore":"node_modules\ndist\n.env\n.env.*\n!.env.example\n",
  ".env.example":"DATABASE_URL=\nVITE_SUPABASE_URL=\nVITE_SUPABASE_ANON_KEY=\nPORT=\n",
  "index.html":'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Workspace</title></head><body style="margin:0"><div id="root"></div><script type="module" src="/src/main.jsx"></script></body></html>',
  "vite.config.js":'export default {server:{proxy:{"/api":"http://localhost:3000"}}};',
  "src/main.jsx":`import React, {useEffect, useState} from "react";
import {createRoot} from "react-dom/client";
import {createClient} from "@supabase/supabase-js";
import App from "./App.jsx";
import "./styles.css";

const auth = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY).auth;
async function api(path, options={}) {
  if (!path.startsWith("/") || path.startsWith("//")) throw Error("Invalid API path");
  const {data:{session}} = await auth.getSession();
  if (!session) throw Error("Please sign in");
  const response = await fetch("/api"+path,{
    method:options.method||"GET",
    headers:{Authorization:"Bearer "+session.access_token,"Content-Type":"application/json"},
    body:options.body === undefined ? undefined : JSON.stringify(options.body),
    redirect:"error"
  });
  const data=await response.json().catch(()=>null);
  if(!response.ok) throw Error(data?.error || "Request failed");
  return data;
}
function Root(){
  const [session,setSession]=useState(undefined);
  const [message,setMessage]=useState("");
  useEffect(()=>{
    const {data}=auth.onAuthStateChange((_,s)=>setSession(s));
    return ()=>data.subscription.unsubscribe();
  },[]);
  if(session===undefined) return <p>Loading account…</p>;
  if(session) return <App key={session.user.id} api={api} user={session.user} signOut={()=>auth.signOut()}/>;
  return <form style={{display:"grid",gap:16,maxWidth:380,margin:"12vh auto",padding:24}} onSubmit={async e=>{
    e.preventDefault();
    const input=new FormData(e.currentTarget);
    const credentials={email:input.get("email"),password:input.get("password")};
    const signup=e.nativeEvent.submitter.value==="signup";
    const {error}=signup?await auth.signUp(credentials):await auth.signInWithPassword(credentials);
    setMessage(error?error.message:signup?"Check your email to confirm your account.":"");
  }}>
    <h1>Sign in</h1>
    <label>Email <input required type="email" name="email" autoComplete="email"/></label>
    <label>Password <input required type="password" name="password" minLength={8} autoComplete="current-password"/></label>
    <button>Sign in</button><button value="signup">Create account</button>
    <p role="status">{message}</p>
  </form>;
}
createRoot(document.getElementById("root")).render(<Root/>);
`,
  "server/index.js":`import express from "express";
import helmet from "helmet";
import {rateLimit} from "express-rate-limit";
import pg from "pg";
import {createClient} from "@supabase/supabase-js";
import {register} from "./routes.js";
const {DATABASE_URL,VITE_SUPABASE_URL,VITE_SUPABASE_ANON_KEY,PORT}=process.env;
if (!DATABASE_URL || !VITE_SUPABASE_URL || !VITE_SUPABASE_ANON_KEY) throw Error("Configure .env before starting");
const pool=new pg.Pool({connectionString:DATABASE_URL,max:10,statement_timeout:10000,connectionTimeoutMillis:5000});
const {auth}=createClient(VITE_SUPABASE_URL,VITE_SUPABASE_ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const app=express();
app.disable("x-powered-by");
app.use(helmet());
app.get("/health",(_,res)=>res.json({ok:true}));
const router=express.Router();
router.use(rateLimit({limit:120,windowMs:60000}),express.json({limit:"256kb"}));
router.use(async(req,res,next)=>{
  const match=req.get("authorization")?.match(/^Bearer (.+)$/i);
  if(!match) return res.status(401).json({error:"Sign in required"});
  const {data,error}=await auth.getUser(match[1]);
  if(error || !data.user) return res.status(401).json({error:"Invalid session"});
  req.user=data.user;
  next();
});
register(router,pool);
router.use((_,res)=>res.status(404).json({error:"Unknown route"}));
app.use("/api",router);
app.use(express.static("dist"));
app.use((err,req,res,next)=>{
  if(res.headersSent) return next(err);
  const code=err.status>=400 && err.status<500?err.status:500;
  res.status(code).json({error:code===500?"Request failed":"Invalid request"});
});
const server=app.listen(Number(PORT)||3000);
process.once("SIGTERM",()=>server.close(()=>pool.end()));
`,
  "BUILDER.md":`# Run this application

Use Node 22.14 or later. Review the generated code, tests and database/schema.sql before running it. Create a separate PostgreSQL database and configure a Supabase Auth project with email sign-in. Review access controls, configure a least-privilege database role, apply the reviewed schema to the new database, and copy .env.example to .env. Use the public Supabase URL and publishable or anonymous key. Never put a service key in a VITE variable. Configure DATABASE_URL for your database with TLS.

Run npm install, npm test, npm run build and npm start. Open http://localhost:3000. For development, run npm run dev alongside npm start. The API listens under /api. The Studio preview substitutes local example data and does not exercise authentication or PostgreSQL.

Before release, test tenant and row permissions, review generated routes against docs/api_spec.json, audit dependencies, configure HTTPS and monitoring, and verify backup and rollback procedures. No infrastructure has been provisioned.
`
};
