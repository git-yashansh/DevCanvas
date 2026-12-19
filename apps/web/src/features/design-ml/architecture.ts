import type { Architecture, ServiceType } from "@/lib/types/architecture";
import { modules, type LocalDesign } from "./modules";

export function buildArchitecture(plan: LocalDesign): Architecture {
  const names = plan.modules.map(k => modules[k][0]);
  const database = {postgresql:"PostgreSQL",mysql:"MySQL",sqlite:"SQLite"}[plan.dialect];
  const architecture:Architecture = {
    localDesign:plan,
    summary:"Local model draft for " + names.join(", ") + ". Logical API modules share " + database +
      ". Deploy together initially. Hosting costs require workload estimates.",
    services:[], connections:[], dataFlows:[], estimatedCost:{monthly:0,breakdown:[]},
    considerations:{
      scaling:["Measure per-module request volume and query latency before separating deployments."],
      security:["Authenticate all API requests and check access to each requested record."],
      reliability:["Test database restore and handle transient failures with bounded retries."]
    }
  };
  function service(id:string,name:string,type:ServiceType,technology:string,description:string) {
    architecture.services.push({id,name,type,technology,description,
      scaling:type==="database"?"vertical":type==="external"||type==="client"?"n/a":"horizontal"});
  }
  function connect(from:string,to:string,label:string,async=false) {
    architecture.connections.push({from,to,label,type:async?"async":"sync"});
  }
  service("client","Application","client","React","Collect user input and display saved data.");
  service("api","Application API","gateway","Node.js","Validate requests, authenticate users and dispatch to modules.");
  service("db","Application database","database",database,"Persist user identities and domain records.");
  connect("client","api","HTTPS");
  connect("api","db","Lookup account");
  for (const key of plan.modules) {
    const [name,description] = modules[key];
    service(key,name,"api","TypeScript",description);
    connect("api",key,key==="messaging"?"WebSocket":"Call");
    connect(key,"db","SQL");
    architecture.dataFlows.push({id:key,name,steps:["client","api",key,"db"]});
  }
  if (plan.modules.includes("media")) {
    service("objects","Object storage","storage","S3-compatible storage","Store uploaded content outside the SQL database.");
    connect("media","objects","Signed upload");
    architecture.considerations.security.push("Limit signed upload URLs by object, size and expiry.");
  }
  if (plan.modules.includes("billing")) {
    service("processor","Payment provider","external","Hosted checkout","Collect payment details and return provider references.");
    connect("billing","processor","Create checkout");
    connect("processor","billing","Signed webhook",true);
    architecture.considerations.reliability.push("Deduplicate payment callbacks by provider reference.");
  }
  if (plan.modules.includes("teams")) architecture.considerations.security.push("Check workspace membership and roles on every tenant-scoped operation.");
  if (plan.modules.includes("booking")) architecture.considerations.reliability.push("Use a transaction to claim an available time slot.");
  const jobs = plan.modules.filter(k => k==="notifications" || k==="analytics");
  if (jobs.length) {
    service("queue","Job queue","queue","RabbitMQ","Buffer background jobs for retry.");
    service("worker","Job worker","worker","Node.js","Process "+jobs.join(" and ")+" outside the request cycle.");
    for (const key of jobs) {
      connect(key,"queue","Enqueue",true);
      architecture.dataFlows.push({id:key+"_async",name:modules[key][0]+" jobs",steps:[key,"queue","worker","db"]});
    }
    connect("queue","worker","Consume",true);
    connect("worker","db","Record outcome");
    if (jobs.includes("notifications")) {
      service("delivery","Delivery provider","external","Email or push API","Send queued messages.");
      connect("worker","delivery","Send");
    }
    architecture.considerations.reliability.push("Use idempotent workers and move repeatedly failed jobs to a dead-letter queue.");
  }
  return architecture;
}
