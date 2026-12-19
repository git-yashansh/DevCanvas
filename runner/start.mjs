import { createServer } from "node:http";
import { handleRun } from "./service.mjs";

if (!process.env.VITE_SUPABASE_URL || !process.env.VITE_SUPABASE_ANON_KEY) throw Error("Supabase configuration required");
const server = createServer((req,res) => {
  if (req.url !== "/api/test-runner") { res.writeHead(404); res.end(); return; }
  void handleRun(req,res);
});
server.requestTimeout = 15000;
server.listen(8787, "127.0.0.1", () => console.log("DevCanvas runner listening on loopback port 8787"));
if (process.argv.includes("--dev")) {
  process.env.VITE_ISOLATED_RUNNER = "true";
  const { createServer: createVite } = await import("vite");
  const app = await createVite({ cacheDir:"node_modules/.vite-isolated", server:{host:"127.0.0.1",port:5174,proxy:{"/api/test-runner":"http://127.0.0.1:8787"}} });
  await app.listen();
  app.printUrls();
}
