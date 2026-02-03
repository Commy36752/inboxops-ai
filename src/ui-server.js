import http from "http";
import fs from "fs";
import path from "path";
import url from "url";

import { loadRules } from "./loadRules.js"
import { evaluateMessage } from "./evaluate.js";

const rules = loadRules();

const PORT = process.env.PORT ? Number(process.env.PORT) : 8787;
const PUBLIC_DIR = path.join(process.cwd(), "public");

function sendJson(res, status, body, headers = {}) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", ...headers });
  res.end(JSON.stringify(body));
}

function serveFile(res, filePath, contentType) {
  try {
    const buf = fs.readFileSync(filePath);
    res.writeHead(200, { "Content-Type": contentType });
    res.end(buf);
  } catch {
    res.writeHead(404);
    res.end("Not found");
  }
}

const server = http.createServer((req, res) => {
  const parsed = url.parse(req.url, true);

  // Static
  if (req.method === "GET" && (parsed.pathname === "/" || parsed.pathname === "/index.html")) {
    return serveFile(res, path.join(PUBLIC_DIR, "index.html"), "text/html; charset=utf-8");
  }

  // API
  if (req.method === "POST" && parsed.pathname === "/api/analyze") {
    let data = "";
    req.on("data", (chunk) => (data += chunk));
    req.on("end", () => {
      try {
        const payload = JSON.parse(data || "{}");
        const text = String(payload.text || "").trim();
        if (!text) return sendJson(res, 400, { error: "Missing text" });

        // UI must NOT inherit terminal overrides
        delete process.env.FOLLOWUP_ANSWER;

        const result = evaluateMessage(text, rules);
        return sendJson(res, 200, result);
      } catch (e) {
        return sendJson(res, 500, { error: "Server error", details: String(e?.message || e) });
      }
    });
    return;
  }

  res.writeHead(404);
  res.end("Not found");
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`InboxOps UI: http://localhost:${PORT}`);
  console.log(`iPhone: http://192.168.1.12:${PORT}`);
});
