import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_INDEX = path.join(ROOT_DIR, 'dist', 'index.html');
const SERVER_ENTRY = path.join(ROOT_DIR, 'server', 'index.mjs');
const PROFILE_DIR = path.join(ROOT_DIR, '.sigmastory-profile');
const PORT = Number(process.env.API_PORT || 3001);
const APP_URL = `http://127.0.0.1:${PORT}/`;

function checkHealth() {
  return new Promise((resolve) => {
    const req = http.get(`http://127.0.0.1:${PORT}/api/health`, (res) => {
      res.resume();
      resolve(res.statusCode === 200);
    });
    req.on('error', () => resolve(false));
    req.setTimeout(800, () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function waitForServer(timeoutMs = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await checkHealth()) return true;
    await new Promise((r) => setTimeout(r, 150));
  }
  return false;
}

function findDesktopBrowser() {
  const candidates = [
    path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Microsoft\\Edge\\Application\\msedge.exe'),
    path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Microsoft\\Edge\\Application\\msedge.exe'),
    path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Google\\Chrome\\Application\\chrome.exe'),
    path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Google\\Chrome\\Application\\chrome.exe'),
    path.join(process.env.LOCALAPPDATA || '', 'Google\\Chrome\\Application\\chrome.exe'),
    path.join(process.env.LOCALAPPDATA || '', 'BraveSoftware\\Brave-Browser\\Application\\brave.exe'),
  ];
  return candidates.find((p) => p && fs.existsSync(p)) || null;
}

const SRC_DIR = path.join(ROOT_DIR, 'src');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const MENU_BG_DEST = path.join(PUBLIC_DIR, 'menu-bg.jpg');
const MENU_BG_SRC = 'C:\\Users\\Daniel\\.gemini\\antigravity\\brain\\d7a50533-7e75-439f-992d-bf9e580c1066\\sigmastory_key_art_pixel_bg_1796806017330.jpg';

function syncMenuArtwork() {
  try {
    if (!fs.existsSync(MENU_BG_DEST) && fs.existsSync(MENU_BG_SRC)) {
      fs.mkdirSync(PUBLIC_DIR, { recursive: true });
      fs.copyFileSync(MENU_BG_SRC, MENU_BG_DEST);
      console.log('[SigmaStory] Installed Main Menu pixel key art -> public/menu-bg.jpg');
    }
  } catch (err) {
    console.warn('[SigmaStory] Could not copy menu-bg.jpg:', err?.message || err);
  }
}

function newestMtimeMs(targetPath) {
  if (!fs.existsSync(targetPath)) return 0;
  const stat = fs.statSync(targetPath);
  if (!stat.isDirectory()) return stat.mtimeMs;
  let max = stat.mtimeMs;
  for (const entry of fs.readdirSync(targetPath, { withFileTypes: true })) {
    const child = newestMtimeMs(path.join(targetPath, entry.name));
    if (child > max) max = child;
  }
  return max;
}

function needsRebuild() {
  if (!fs.existsSync(DIST_INDEX)) return true;
  const distTime = fs.statSync(DIST_INDEX).mtimeMs;
  const latestSrc = Math.max(
    newestMtimeMs(SRC_DIR),
    newestMtimeMs(PUBLIC_DIR),
    newestMtimeMs(path.join(ROOT_DIR, 'index.html')),
    newestMtimeMs(path.join(ROOT_DIR, 'package.json')),
  );
  return latestSrc > distTime;
}

function ensureBuilt() {
  syncMenuArtwork();
  if (!needsRebuild()) return true;
  console.log('[SigmaStory] Source changes detected — building latest game bundle...');
  const build = spawnSync(
    process.platform === 'win32' ? 'npm.cmd' : 'npm',
    ['run', 'build'],
    {
      cwd: ROOT_DIR,
      stdio: 'inherit',
      shell: process.platform === 'win32',
    },
  );
  return build.status === 0;
}

async function main() {
  const buildOnly = process.argv.includes('--build-only');
  if (!ensureBuilt()) {
    console.error('[SigmaStory] Build failed. See error above.');
    process.exit(1);
  }
  if (buildOnly) {
    process.exit(0);
  }

  let serverProc = null;
  const alreadyRunning = await checkHealth();

  if (!alreadyRunning) {
    serverProc = spawn(process.execPath, [SERVER_ENTRY], {
      cwd: ROOT_DIR,
      env: { ...process.env, API_PORT: String(PORT) },
      stdio: 'ignore',
      windowsHide: true,
    });
  }

  const ready = await waitForServer(10000);
  if (!ready) {
    console.error(`[SigmaStory] Server failed to start on ${APP_URL}`);
    if (serverProc && !serverProc.killed) serverProc.kill();
    process.exit(1);
  }

  const cleanup = () => {
    if (serverProc && !serverProc.killed) {
      try {
        serverProc.kill();
      } catch {
        // Ignore shutdown race
      }
    }
  };
  process.on('SIGINT', () => {
    cleanup();
    process.exit(0);
  });
  process.on('SIGTERM', () => {
    cleanup();
    process.exit(0);
  });

  const browserExe = findDesktopBrowser();
  if (browserExe) {
    fs.mkdirSync(PROFILE_DIR, { recursive: true });
    // Launch in standalone native desktop app mode (no tabs, no URL bar) with its own profile
    const appWin = spawn(
      browserExe,
      [
        `--app=${APP_URL}`,
        `--user-data-dir=${PROFILE_DIR}`,
        '--window-size=1280,820',
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-features=Translate',
      ],
      {
        cwd: ROOT_DIR,
        stdio: 'ignore',
      },
    );
    appWin.on('exit', () => {
      cleanup();
      process.exit(0);
    });
    return;
  }

  // Fallback: open in default system browser and keep server alive
  if (process.platform === 'win32') {
    spawn('cmd.exe', ['/c', 'start', '', APP_URL], { stdio: 'ignore', windowsHide: true });
  } else {
    console.log(`[SigmaStory] Open ${APP_URL} in your browser.`);
  }
}

main().catch((err) => {
  console.error('[SigmaStory Launcher Error]', err);
  process.exit(1);
});
