"use strict";

const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");

const root = __dirname;
const env = Object.create(null);
const envPath = path.join(root, ".env.local");
try {
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match) continue;
    env[match[1]] = match[2].replace(/^(?:"([\s\S]*)"|'([\s\S]*)')$/, (_, doubleQuoted, singleQuoted) => doubleQuoted ?? singleQuoted);
  }
} catch {
  // The server can still serve the website without local Supabase settings.
}

// Public defaults so the local preview also works without .env.local.
// Environment variables and .env.local take priority over these values.
const publicDefaults = {
  SUPABASE_URL: "https://raxkiusyudzsyzncjoka.supabase.co",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_zP8aA1PfYzXJ8oLvXBmT9Q_pGeAYsdN"
};

const mimeTypes = {
  ".css": "text/css; charset=utf-8",
  ".gif": "image/gif",
  ".html": "text/html; charset=utf-8",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".mp4": "video/mp4",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp"
};

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    "Cache-Control": "no-store, max-age=0",
    "Content-Type": "application/json; charset=utf-8",
    "X-Content-Type-Options": "nosniff"
  });
  res.end(JSON.stringify(data));
}

const server = http.createServer((req, res) => {
  const requestUrl = new URL(req.url || "/", "http://127.0.0.1");
  if (requestUrl.pathname === "/api/config") {
    if (req.method !== "GET") return sendJson(res, 405, { error: "Method not allowed" });
    const anonKey = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_ANON_KEY || env.SUPABASE_PUBLISHABLE_KEY || publicDefaults.SUPABASE_PUBLISHABLE_KEY;
    return sendJson(res, 200, { url: process.env.SUPABASE_URL || env.SUPABASE_URL || publicDefaults.SUPABASE_URL, anonKey });
  }

  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { Allow: "GET, HEAD" });
    return res.end("Method not allowed");
  }

  let pathname;
  try {
    pathname = decodeURIComponent(requestUrl.pathname).replace(/\\/g, "/");
  } catch {
    res.writeHead(400);
    return res.end("Bad request");
  }
  if (pathname === "/") pathname = "/index.html";
  if (/^\/(admin)\/?$/i.test(pathname)) pathname = "/admin.html";
  const filePath = path.resolve(root, `.${pathname}`);
  if (!filePath.startsWith(root + path.sep)) {
    res.writeHead(403);
    return res.end("Forbidden");
  }

  const extension = path.extname(filePath).toLowerCase();
  const contentType = mimeTypes[extension];
  if (!contentType || path.basename(filePath).startsWith(".")) {
    res.writeHead(404);
    return res.end("Not found");
  }

  fs.stat(filePath, (statError, stat) => {
    if (statError || !stat.isFile()) {
      res.writeHead(404);
      return res.end("Not found");
    }
    res.setHeader("Accept-Ranges", "bytes");
    res.setHeader("Content-Type", contentType);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", extension === ".html" || extension === ".js" || extension === ".css" ? "no-cache" : "public, max-age=3600");
    if (req.method === "HEAD") {
      res.setHeader("Content-Length", stat.size);
      res.writeHead(200);
      return res.end();
    }

    const range = req.headers.range?.match(/^bytes=(\d*)-(\d*)$/);
    if (range) {
      const start = range[1] ? Number(range[1]) : 0;
      const end = range[2] ? Math.min(Number(range[2]), stat.size - 1) : stat.size - 1;
      if (start > end || start >= stat.size) {
        res.writeHead(416, { "Content-Range": `bytes */${stat.size}` });
        return res.end();
      }
      res.writeHead(206, {
        "Content-Length": end - start + 1,
        "Content-Range": `bytes ${start}-${end}/${stat.size}`
      });
      return fs.createReadStream(filePath, { start, end }).pipe(res);
    }

    res.setHeader("Content-Length", stat.size);
    res.writeHead(200);
    fs.createReadStream(filePath).pipe(res);
  });
});

const port = Number(process.env.PORT) || 4173;
server.listen(port, "127.0.0.1", () => {
  console.log(`Aflal Curtain Center preview: http://127.0.0.1:${port}`);
});
