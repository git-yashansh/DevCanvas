import { spawn, execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { validPath, environment } from "../apps/web/src/features/studio/files.ts";

const running = new Set();

export function prepare(files, selected, coverage) {
  const paths = Object.keys(files);
  if (paths.length > 1000 || paths.some(p => !validPath(p) || typeof files[p] !== "string") ||
      Buffer.byteLength(JSON.stringify(files)) > 4194304 || environment(files).warnings.length)
    throw Error("Check file sizes, paths and potential secrets.");
  const all = paths.filter(p => /\.test\.[jt]sx?$/.test(p));
  const tests = selected ?? all;
  if (!Array.isArray(tests) || !tests.length || tests.length > 300 || new Set(tests).size !== tests.length ||
      tests.some(p => !all.includes(p)) || all.length > 300)
    throw Error("Select valid saved tests. Up to 300 test files are supported.");
  return { files, tests, excluded: all.filter(p => !tests.includes(p)), coverage: coverage === true };
}

export function execute(payload, signal, log) {
  signal.throwIfAborted();
  const name = "dc-" + randomUUID();
  return new Promise((resolve, reject) => {
    const child = spawn("docker", ["run","--rm","-i","--pull=never","--name",name,"--network=none",
      "--read-only","--cpus=1","--memory=768m","--memory-swap=768m","--pids-limit=96",
      "--cap-drop=ALL","--security-opt=no-new-privileges","--user=1000:1000","--init",
      "--tmpfs","/tmp:rw,nosuid,nodev,size=96m,mode=1777",
      "--tmpfs","/opt/dc/work:rw,nosuid,nodev,size=64m,uid=1000,gid=1000,mode=0700",
      "devcanvas-tests:1"], { windowsHide:true });
    let out = "", bytes = 0, failure;
    const stop = () => {
      if (failure) return;
      failure = Error("Execution stopped or output limit reached.");
      execFile("docker",["rm","-f",name],{windowsHide:true,timeout:10000},()=>{});
      child.kill();
    };
    signal.addEventListener("abort", stop, { once:true });
    child.stdin.on("error", () => {});
    child.on("error", () => reject(Error("Docker unavailable.")));
    child.stderr.setEncoding("utf8").on("data", chunk => {
      bytes += Buffer.byteLength(chunk);
      if (bytes > 524288) stop();
      else log(chunk);
    });
    child.stdout.setEncoding("utf8").on("data", chunk => {
      if (out.length + chunk.length > 2000000) stop();
      else out += chunk;
    });
    child.on("close", code => {
      signal.removeEventListener("abort", stop);
      if (failure || code !== 0) return reject(failure ?? Error("Container stopped before producing results."));
      try { resolve(JSON.parse(out)); } catch { reject(Error("Invalid test report.")); }
    });
    child.stdin.end(JSON.stringify(payload));
  });
}

export async function handleRun(req, res) {
  const fail = (status, message) => { res.writeHead(status, {"Content-Type":"text/plain"}); res.end(message); };
  if (req.method !== "POST") return fail(405, "POST required.");
  const auth = req.headers.authorization;
  if (!auth?.startsWith("Bearer ")) return fail(401,"Sign in again.");
  const abort = new AbortController();
  res.once("close", () => abort.abort());
  let owner, timer;
  const send = event => { if (!res.destroyed) res.write(JSON.stringify(event) + "\n"); };
  try {
    let input = "";
    req.setEncoding("utf8");
    for await (const chunk of req) {
      input += chunk;
      if (input.length > 80000) return fail(413,"Selection too large.");
    }
    const { id, revision, selected, coverage, timeout } = JSON.parse(input);
    if (!/^[\da-f-]{36}$/i.test(id) || !Number.isSafeInteger(revision) || revision < 1 || ![60,120,180,300].includes(timeout))
      return fail(400,"Invalid checkpoint or timeout.");
    const db = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY, {
      auth:{ persistSession:false, autoRefreshToken:false }, global:{ headers:{Authorization:auth} }
    });
    const { data:{user} } = await db.auth.getUser(auth.slice(7));
    if (!user) return fail(401,"Sign in again.");
    if (running.has(user.id) || running.size >= 2) return fail(429,"Runner is busy. Try again shortly.");
    owner = user.id;
    running.add(owner);
    const {data,error} = await db.from("project_snapshots").select("files").eq("project_id",id)
      .eq("revision",revision).abortSignal(abort.signal).single();
    if (error || !data) return fail(403,"Checkpoint unavailable.");
    const payload = prepare(data.files,selected,coverage);
    res.writeHead(200,{"Content-Type":"application/x-ndjson","Cache-Control":"no-store","X-Accel-Buffering":"no"});
    send({log:"Starting isolated container…\n"});
    timer = setTimeout(() => abort.abort(), timeout * 1000);
    const report = await execute(payload, abort.signal, log => send({log}));
    send({report});
    res.end();
  } catch (error) {
    if (res.destroyed) return;
    if (!res.headersSent) return fail(400,"Unable to load this checkpoint. Check file limits and runner configuration.");
    send({error:error.message});
    res.end();
  } finally {
    clearTimeout(timer);
    if (owner) running.delete(owner);
  }
}
