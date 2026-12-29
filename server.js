/**
 * PARTH – Voice for People (Local Development Server)
 *
 * When deployed to Vercel, Vercel automatically serves:
 *   - frontend/dist   -> unified React app (CDN)
 *   - /api/health     -> api/health.js (Serverless Function)
 *   - /api/transcribe -> api/transcribe.js (Serverless Function)
 *   - /api/analyze    -> api/analyze.js (Serverless Function)
 *
 * Locally, `npm start` runs all three API routes AND serves frontend/dist
 * once built with `cd frontend && npm run build`.
 */

const fs = require("fs");
const http = require("http");
const path = require("path");
const {
  SARVAM_MODEL,
  sendJson,
  handleHealth,
  handleTranscribe,
} = require("./lib/sarvam");
const { SARVAM_CHAT_MODEL, handleAnalyze } = require("./lib/analyze");
const { SARVAM_TTS_MODEL, handleSpeak } = require("./lib/tts");
const { handleDraftComplaint } = require("./lib/draftComplaint");

/**
 * Simple .env loader (no extra npm packages needed).
 * Never overwrites variables already set in your system environment.
 */
function loadEnvFile(filePath = path.join(__dirname, ".env")) {
  if (!fs.existsSync(filePath)) return;

  const content = fs.readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;

    const eqIndex = line.indexOf("=");
    if (eqIndex === -1) continue;

    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (key && process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

loadEnvFile();

const PORT = Number(process.env.PORT) || 3000;
const FRONTEND_DIST = path.join(__dirname, "frontend", "dist");
const HAS_FRONTEND_BUILD = fs.existsSync(path.join(FRONTEND_DIST, "index.html"));

const STATIC_CONTENT_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

function serveStaticFile(reqPath, res) {
  if (!HAS_FRONTEND_BUILD) {
    return sendJson(res, 200, {
      status: "ok",
      message:
        "PARTH API server is running (/api/health, /api/transcribe, /api/analyze). Run `cd frontend && npm install && npm run dev` (or `npm run build`) to serve the React UI.",
    });
  }

  let decodedPath;
  try {
    decodedPath = decodeURIComponent(reqPath);
  } catch {
    return sendJson(res, 400, { error: "BAD_REQUEST", message: "Invalid URL path." });
  }

  const relativePath = decodedPath === "/" ? "index.html" : decodedPath.replace(/^\/+/, "");
  const filePath = path.resolve(FRONTEND_DIST, relativePath);

  if (!filePath.startsWith(FRONTEND_DIST + path.sep) && filePath !== path.join(FRONTEND_DIST, "index.html")) {
    return sendJson(res, 403, { error: "FORBIDDEN", message: "Access denied." });
  }

  fs.stat(filePath, (statErr, stats) => {
    if (statErr || !stats.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not found");
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = STATIC_CONTENT_TYPES[ext] || "application/octet-stream";

    res.writeHead(200, {
      "Content-Type": contentType,
      "Content-Length": stats.size,
      "X-Content-Type-Options": "nosniff",
    });
    fs.createReadStream(filePath).pipe(res);
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const pathname = url.pathname;

  if (pathname === "/api/health") {
    return handleHealth(req, res);
  }

  if (pathname === "/api/transcribe") {
    handleTranscribe(req, res).catch((err) => {
      console.error("Unhandled error in /api/transcribe:", err?.message || err);
      if (!res.headersSent) {
        sendJson(res, 500, {
          error: "SERVER_ERROR",
          message: "Unexpected server error while processing audio.",
        });
      }
    });
    return;
  }

  if (pathname === "/api/analyze") {
    handleAnalyze(req, res).catch((err) => {
      console.error("Unhandled error in /api/analyze:", err?.message || err);
      if (!res.headersSent) {
        sendJson(res, 500, {
          error: "SERVER_ERROR",
          message: "Unexpected server error while analyzing complaint.",
        });
      }
    });
    return;
  }

  if (pathname === "/api/speak") {
    handleSpeak(req, res).catch((err) => {
      console.error("Unhandled error in /api/speak:", err?.message || err);
      if (!res.headersSent) {
        sendJson(res, 500, {
          error: "SERVER_ERROR",
          message: "Unexpected server error while generating speech.",
        });
      }
    });
    return;
  }

  if (pathname === "/api/draft-complaint") {
    handleDraftComplaint(req, res).catch((err) => {
      console.error("Unhandled error in /api/draft-complaint:", err?.message || err);
      if (!res.headersSent) {
        sendJson(res, 500, {
          error: "SERVER_ERROR",
          message: "Unexpected server error while drafting formal complaints.",
        });
      }
    });
    return;
  }

  if (pathname.startsWith("/api/")) {
    return sendJson(res, 404, {
      error: "NOT_FOUND",
      message: "API endpoint not found.",
    });
  }

  if (req.method === "GET" || req.method === "HEAD") {
    return serveStaticFile(pathname, res);
  }

  return sendJson(res, 405, {
    error: "METHOD_NOT_ALLOWED",
    message: "Method not allowed.",
  });
});

server.listen(PORT, () => {
  const { getSarvamApiKeys } = require("./lib/apiKeys");
  const keyCount = getSarvamApiKeys().length;
  const keyStatus =
    keyCount === 0
      ? "MISSING (set SARVAM_API_KEY in .env or environment)"
      : keyCount === 1
        ? "configured (1 key)"
        : `configured (${keyCount} keys with auto-failover)`;
  console.log(`PARTH – Voice for People running at http://localhost:${PORT}`);
  console.log(
    HAS_FRONTEND_BUILD
      ? "Serving React build from frontend/dist"
      : "API-only mode (build frontend/dist to serve the UI from this port)"
  );
  console.log(
    `STT: ${SARVAM_MODEL} | Chat: ${SARVAM_CHAT_MODEL} | TTS: ${SARVAM_TTS_MODEL} | API key: ${keyStatus}`
  );
});
