// Model Fight Night — tiny zero-dependency server.
// Serves the static app and proxies chat calls to the Otari gateway
// (https://api.otari.ai) so the API key never reaches the browser.
import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const dir = fileURLToPath(new URL(".", import.meta.url));
const PORT = process.env.PORT || 4173;
const OTARI_BASE = (process.env.OTARI_BASE_URL || "https://api.otari.ai/api/v1").replace(/\/$/, "");
const OTARI_KEY = process.env.OTARI_API_KEY || "";

const MIME = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png" };

async function otariChatOnce({ model, messages, max_tokens = 800 }) {
  const res = await fetch(`${OTARI_BASE}/chat/completions`, {
    method: "POST",
    headers: { "Authorization": `Bearer ${OTARI_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model, messages, max_tokens, temperature: 0.85 }),
    signal: AbortSignal.timeout(150000),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Otari ${res.status}: ${text.slice(0, 300)}`);
  const data = JSON.parse(text);
  return {
    text: data.choices?.[0]?.message?.content?.trim() || "",
    usage: data.usage || null,
    model: data.model || model,
  };
}

async function otariChat(payload) {
  if (!OTARI_KEY) throw new Error("OTARI_API_KEY is not set on the server");
  let lastErr;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const out = await otariChatOnce(payload);
      if (out.text) return out;
      lastErr = new Error(`empty completion from ${payload.model}`);
    } catch (e) { lastErr = e; }
    console.log(`[turn] attempt ${attempt} failed for ${payload.model}: ${lastErr.message}; retrying`);
    await new Promise((r) => setTimeout(r, 2000));
  }
  throw lastErr;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  if (url.pathname === "/api/turn" && req.method === "POST") {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", async () => {
      try {
        const payload = JSON.parse(body || "{}");
        console.log(`[turn] -> ${payload.model}`);
        const t0 = Date.now();
        const out = await otariChat(payload);
        console.log(`[turn] <- ${payload.model} ${Date.now() - t0}ms ${out.text.length} chars`);
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify(out));
      } catch (e) {
        res.writeHead(502, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: String(e.message || e) }));
      }
    });
    return;
  }
  if (url.pathname === "/api/config") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({
      modelA: process.env.MODEL_A || "alibaba/qwen3-30b-a3b-instruct-2507",
      modelB: process.env.MODEL_B || "deepseek/deepseek-v3.2",
      judgeModel: process.env.JUDGE_MODEL || "meta/llama-3.3-70b-instruct",
      gateway: OTARI_BASE,
      keyConfigured: Boolean(OTARI_KEY),
    }));
    return;
  }
  const DENY = new Set(["server.mjs", "test-fight.mjs", ".env"]);
  const rel = url.pathname === "/" ? "index.html" : url.pathname.slice(1);
  if (DENY.has(rel)) { res.writeHead(404); res.end("not found"); return; }
  const path = normalize(join(dir, rel));
  if (!path.startsWith(dir)) { res.writeHead(403); res.end(); return; }
  try {
    const data = await readFile(path);
    res.writeHead(200, { "Content-Type": MIME[extname(path)] || "application/octet-stream" });
    res.end(data);
  } catch { res.writeHead(404); res.end("not found"); }
});

server.listen(PORT, () => console.log(`Model Fight Night on http://localhost:${PORT} via Otari gateway ${OTARI_BASE}`));
