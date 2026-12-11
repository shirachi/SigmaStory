// Shared by verify-smoke.mjs and compare-slice.mjs: serve a built game, launch a headless browser, seeded random.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { chromium } from 'playwright-core';

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };

/** mulberry32: a whole run replays from the seed. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Serves a build folder on a spare 127.0.0.1 port. `/api/` goes to `backend` (see fakeBackend.mjs), never to port 3001. */
export async function serveBuild(dist, backend) {
  const server = createServer(async (req, res) => {
    const path = decodeURIComponent((req.url ?? '/').split('?')[0]);
    if (path.startsWith('/api/')) { await backend.handle(path, req, res); return; }
    const file = normalize(join(dist, path === '/' ? 'index.html' : path));
    if (file !== dist && !file.startsWith(dist + sep)) { res.writeHead(403).end(); return; }
    try {
      const data = await readFile(file);
      res.writeHead(200, { 'Content-Type': MIME[extname(file)] ?? 'application/octet-stream' }).end(data);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  return { url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() };
}

const SOFTWARE_GL = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

/** Which WebGL renderer a blank page gets, or null when the browser cannot create a context at all. */
async function probeWebgl(browser) {
  const page = await browser.newPage();
  try {
    return await page.evaluate(() => {
      const gl = document.createElement('canvas').getContext('webgl2') ?? document.createElement('canvas').getContext('webgl');
      if (!gl) return null;
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      return String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unknown renderer');
    });
  } finally {
    await page.close();
  }
}

export async function launchBrowser(extraArgs = []) {
  // Without these, Chromium throttles a page it considers backgrounded to about one frame a second.
  const base = ['--mute-audio', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', ...extraArgs];
  const headless = !process.env.SMOKE_HEADED;
  const tried = [];
  // An installed Chrome or Edge first (no download), then a Playwright-managed Chromium if one is installed.
  // Headless Chrome uses the real GPU when there is one; software GL is the fallback for machines without.
  for (const channel of ['chrome', 'msedge', undefined]) {
    for (const software of process.env.SMOKE_SOFTWARE ? [true] : [false, true]) {
      let browser;
      try {
        browser = await chromium.launch({ channel, headless, args: software ? [...base, ...SOFTWARE_GL] : base });
        const renderer = await probeWebgl(browser);
        if (renderer) return { browser, name: channel ?? 'chromium', renderer, slow: software || /swiftshader|llvmpipe|software/i.test(renderer) };
        tried.push(`${channel ?? 'chromium'}${software ? ' (software GL)' : ''}: no WebGL context`);
        await browser.close();
      } catch (err) {
        await browser?.close().catch(() => {});
        tried.push(`${channel ?? 'chromium'}: ${String(err.message).split('\n')[0]}`);
        break; // this browser is not installed: try the next one
      }
    }
  }
  throw new Error('No Chromium-based browser with WebGL could be launched. Install Chrome or Edge, or run `npx playwright-core install chromium`.\n  ' + tried.join('\n  '));
}
