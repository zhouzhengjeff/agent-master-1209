import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";

const root = process.argv[2] || process.cwd();
const port = Number(process.argv[3] || 8901);
const mime = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".png": "image/png", ".md": "text/plain; charset=utf-8" };

createServer(async (req, res) => {
  try {
    const p = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname));
    const file = join(root, p);
    if (!file.startsWith(normalize(root))) { res.writeHead(403); return res.end("forbidden"); }
    const data = await readFile(file);
    res.writeHead(200, { "content-type": mime[extname(file)] || "application/octet-stream" });
    res.end(data);
  } catch {
    res.writeHead(404); res.end("not found");
  }
}).listen(port, () => console.log(`serving ${root} on http://127.0.0.1:${port}`));
