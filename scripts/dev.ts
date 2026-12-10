import { existsSync } from "node:fs";
import { extname, join, resolve } from "node:path";

const webRoot = resolve("web");
const requestedPort = Number(process.env.PORT ?? "0");
const mimeTypes: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
};

const server = Bun.serve({
  port: Number.isFinite(requestedPort) ? requestedPort : 0,
  hostname: "127.0.0.1",
  fetch(req) {
    const url = new URL(req.url);
    const reqPath = url.pathname === "/" ? "/index.html" : url.pathname;
    const fullPath = resolve(join(webRoot, reqPath));
    if (!fullPath.startsWith(webRoot) || !existsSync(fullPath)) {
      return new Response("Not found", { status: 404 });
    }
    const contentType = mimeTypes[extname(fullPath)] ?? "application/octet-stream";
    return new Response(Bun.file(fullPath), {
      headers: { "Content-Type": contentType, "Cache-Control": "no-store" },
    });
  },
});

console.log(`ai-code-wrap listening at http://127.0.0.1:${server.port}`);
