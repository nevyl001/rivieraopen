// Mide llamadas a Supabase, CPU del servidor y latencia por ruta contra un `next start` local
// arrancado con scripts/perf/fetch-meter.cjs.
// Uso: node scripts/perf/bench.mjs [baseUrl] [repeticiones] > resultado.json
import fs from "node:fs";
import path from "node:path";

const base = process.argv[2] || "http://localhost:3100";
const reps = Number(process.argv[3] || 5);
const dir = process.env.PERF_DIR || "/tmp/riviera-perf";

const routes = (process.env.PERF_ROUTES ||
  "/,/rankings,/api/rankings?categoria=Open&genero=Male,/player/RIV-00000031,/player/RIV-00000011,/galeria,/tournaments")
  .split(",");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function snapshot() {
  let supabase = 0;
  let cpuMicros = 0;
  const byPath = {};
  for (const f of fs.readdirSync(dir)) {
    if (!f.endsWith(".json")) continue;
    try {
      const s = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
      supabase += s.supabase;
      cpuMicros += s.cpuMicros;
      for (const [k, v] of Object.entries(s.supabaseByPath)) {
        byPath[k] = (byPath[k] || 0) + v;
      }
    } catch {}
  }
  return { supabase, cpuMicros, byPath };
}

async function hit(url) {
  const t0 = performance.now();
  const res = await fetch(url, { headers: { "user-agent": "riviera-perf" } });
  const body = await res.arrayBuffer();
  return {
    ms: performance.now() - t0,
    status: res.status,
    bytes: body.byteLength,
    cache: res.headers.get("x-nextjs-cache") || res.headers.get("cache-control"),
  };
}

const results = [];
for (const route of routes) {
  const url = base + route;
  if (!process.env.PERF_COLD) {
    await hit(url);
    await sleep(400);
  }
  const before = snapshot();
  const samples = [];
  for (let i = 0; i < reps; i++) samples.push(await hit(url));
  await sleep(400);
  const after = snapshot();
  const paths = {};
  for (const [k, v] of Object.entries(after.byPath)) {
    const d = v - (before.byPath[k] || 0);
    if (d) paths[k] = +(d / reps).toFixed(1);
  }
  const ms = samples.map((s) => s.ms).sort((a, b) => a - b);
  results.push({
    route,
    status: samples[0].status,
    cache: samples[samples.length - 1].cache,
    supabasePerReq: +((after.supabase - before.supabase) / reps).toFixed(1),
    cpuMsPerReq: +((after.cpuMicros - before.cpuMicros) / reps / 1000).toFixed(1),
    p50Ms: +ms[Math.floor(ms.length / 2)].toFixed(0),
    kb: +(samples[0].bytes / 1024).toFixed(1),
    topSupabasePaths: Object.fromEntries(
      Object.entries(paths)
        .sort((a, b) => b[1] - a[1])
        .slice(0, Number(process.env.PERF_TOP || 8))
    ),
  });
}

console.log(JSON.stringify(results, null, 2));
