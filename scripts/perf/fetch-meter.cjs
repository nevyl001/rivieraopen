// Preload para medir el servidor local: `NODE_OPTIONS="--require ./scripts/perf/fetch-meter.cjs" next start`.
// Escribe por proceso las llamadas a Supabase y el CPU acumulado en $PERF_DIR/<pid>.json.
const fs = require("fs");
const path = require("path");

const dir = process.env.PERF_DIR || "/tmp/riviera-perf";
fs.mkdirSync(dir, { recursive: true });
const file = path.join(dir, `${process.pid}.json`);

const stats = { supabase: 0, supabaseByPath: {}, other: 0 };

function flush() {
  const cpu = process.cpuUsage();
  fs.writeFileSync(
    file,
    JSON.stringify({ ...stats, cpuMicros: cpu.user + cpu.system })
  );
}

const originalFetch = globalThis.fetch;
if (typeof originalFetch === "function") {
  globalThis.fetch = function meteredFetch(input, init) {
    const url =
      typeof input === "string" ? input : input?.url ?? String(input);
    if (url.includes("supabase.co")) {
      stats.supabase += 1;
      const pathAndQuery = url.replace(/^https:\/\/[^/]+/, "");
      const key = (
        process.env.PERF_FULL ? decodeURIComponent(pathAndQuery).slice(0, 160) : pathAndQuery.split("?")[0]
      ).replace(process.env.PERF_RAW ? /$^/ : /[0-9a-f-]{36}/g, ":id");
      stats.supabaseByPath[key] = (stats.supabaseByPath[key] || 0) + 1;
      if (process.env.PERF_BYTES) {
        return originalFetch.call(this, input, init).then((res) => {
          res
            .clone()
            .arrayBuffer()
            .then((buf) => {
              const bytesKey = `bytes:${key}`;
              stats.supabaseByPath[bytesKey] =
                (stats.supabaseByPath[bytesKey] || 0) + buf.byteLength;
            })
            .catch(() => {});
          return res;
        });
      }
    } else {
      stats.other += 1;
    }
    return originalFetch.call(this, input, init);
  };
}

setInterval(flush, 250).unref();
process.on("exit", flush);
flush();
