/**
 * Starts the AI engine (ComfyUI), the website and the internet connection, then opens the browser.
 * Afterwards it stays on guard: a program that stops or no longer answers is started again.
 */
import { spawn, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const comfy = 'D:\\ComfyUI\\ComfyUI_windows_portable';
const engine = 'http://127.0.0.1:8188/api';
const engineUrl = `${engine}/system_stats`;
const site = 'http://localhost:3200';
const website = 'https://live-image-screen.vercel.app';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const say = (text) => console.log(`[${new Date().toLocaleTimeString()}] ${text}`);
const up = (url, ms = 2000) => fetch(url, { signal: AbortSignal.timeout(ms) }).then((r) => r.ok, () => false);
const waitFor = async (url, seconds) => {
  for (let i = 0; i < seconds; i++) { if (await up(url)) return true; await sleep(1000); }
  return false;
};
/** True when a source file changed after the last build, for example a new character. */
const outdated = () => {
  const built = path.join(root, '.next', 'BUILD_ID');
  if (!existsSync(built)) return true;
  const since = statSync(built).mtimeMs;
  return ['next.config.ts', 'proxy.ts', 'instrumentation.ts'].some((f) => statSync(path.join(root, f)).mtimeMs > since) || ['app', 'components', 'lib'].some((d) =>
    readdirSync(path.join(root, d), { recursive: true }).some((f) => statSync(path.join(root, d, f)).mtimeMs > since));
};
/** Name of this PC's Cloudflare tunnel, from .env.local. Without one, a temporary tunnel is used. */
const envFile = path.join(root, '.env.local');
const tunnel = existsSync(envFile) && /^TUNNEL_NAME=([\w-]+)\s*$/m.exec(readFileSync(envFile, 'utf8'))?.[1];
const cloudflared = 'C:\\Program Files (x86)\\cloudflared\\cloudflared.exe';
const children = new Set();
let stopping = false;
const stop = () => { stopping = true; for (const c of children) c.kill(); };
process.on('SIGINT', () => { stop(); process.exit(0); });
process.on('exit', stop);
process.on('unhandledRejection', (e) => say(`Something went wrong, but Kirdar goes on: ${e}`));

/**
 * Keeps one program running. `check` says 'ok', 'miss' or 'stuck'. After enough misses in a row, or when it is stuck,
 * the program is closed and started again. Each new failure waits longer, and ten good minutes reset that.
 */
function keep(name, start, { check, every = 15, misses = 6, grace = 120, waits = [2, 10, 30, 120, 600], running = false }) {
  let child;
  let born = Date.now();
  let missed = 0;
  let failures = 0;
  const open = () => {
    if (stopping) return;
    born = Date.now();
    missed = 0;
    let mine;
    try {
      mine = child = start();
    } catch (e) {
      say(`${name} could not start: ${e.message}`);
      return void setTimeout(open, 30_000);
    }
    children.add(mine);
    let over = false;
    const end = () => {
      if (over) return;
      over = true;
      children.delete(mine);
      if (stopping) return;
      if (Date.now() - born > 10 * 60_000) failures = 0;
      const wait = waits[Math.min(failures++, waits.length - 1)];
      say(`${name} stopped. Starting it again in ${wait} seconds.`);
      child = undefined;
      running = false;
      setTimeout(open, wait * 1000);
    };
    mine.on('exit', end);
    mine.on('error', end);
  };
  if (!running) open();
  void (async () => {
    while (!stopping) {
      await sleep(every * 1000);
      if (!(child || running) || Date.now() - born < grace * 1000) continue;
      const state = await check().catch(() => 'miss');
      missed = state === 'miss' ? missed + 1 : 0;
      if (state !== 'stuck' && missed < misses) continue;
      missed = 0;
      say(`${name} ${state === 'stuck' ? 'is stuck' : 'does not answer'}.`);
      if (child) child.kill();
      else if (!(await up(engineUrl))) { running = false; open(); } // It was started by something else, and is gone.
    }
  })();
}

/** A picture takes about 30 seconds and is given up after 4 minutes, so a job that still runs after 5 is stuck. */
const job = { id: undefined, since: 0 };
async function checkEngine() {
  const res = await fetch(`${engine}/queue`, { signal: AbortSignal.timeout(10_000) });
  const id = (await res.json()).queue_running?.[0]?.[1];
  if (id !== job.id) Object.assign(job, { id, since: Date.now() });
  return id && Date.now() - job.since > 5 * 60_000 ? 'stuck' : 'ok';
}
const checkSite = async () => ((await up(`${site}/api/status`, 10_000)) ? 'ok' : 'miss');
/** Asks the public website, which has to come back to this PC for the answer. */
let connecting = false;
async function checkConnection() {
  if (connecting || !(await up(`${site}/api/status`, 10_000))) return 'ok'; // Not the connection's fault.
  const res = await fetch(`${website}/api/status`, { signal: AbortSignal.timeout(30_000) }).catch(() => null);
  return res?.status === 503 ? 'miss' : 'ok'; // No answer at all means that the internet is off, and a new start does not help.
}

const startEngine = () => {
  copyFileSync(path.join(root, 'comfy', 'kirdar_face.py'), path.join(comfy, 'ComfyUI', 'custom_nodes', 'kirdar_face.py'));
  return spawn(path.join(comfy, 'python_embeded', 'python.exe'),
    ['-s', 'ComfyUI/main.py', '--windows-standalone-build', '--disable-auto-launch', '--listen', '127.0.0.1', '--port', '8188', '--cache-lru', '40', '--vram-headroom', '3', '--extra-model-paths-config', 'D:\\ComfyUI\\models-path.yaml'],
    { cwd: comfy, stdio: ['ignore', 'ignore', 'ignore'] });
};

function openTunnel(args) {
  const link = spawn(cloudflared, ['tunnel', '--no-autoupdate', '--url', 'http://127.0.0.1:3200', ...args], { stdio: ['ignore', 'ignore', 'pipe'] });
  link.stderr.resume();
  return link;
}

const vercel = (args, input) => new Promise((done) => {
  const run = spawn(`npx --yes vercel ${args}`, { cwd: root, shell: true, stdio: ['pipe', 'ignore', 'ignore'] });
  const timer = setTimeout(() => { run.kill(); done(false); }, 180_000);
  run.on('error', () => done(false));
  run.on('exit', (code) => { clearTimeout(timer); done(code === 0); });
  run.stdin.on('error', () => {});
  run.stdin.end(input ?? '');
});

/** Without a fixed address, the tunnel gets a new one at every start, so the website on Vercel has to be told. */
function openTemporaryTunnel() {
  say('Connecting this PC to the website...');
  const link = openTunnel([]);
  connecting = true;
  void (async () => {
    const address = await new Promise((done) => {
      let log = '';
      const timer = setTimeout(() => done(undefined), 60_000);
      link.stderr.on('data', (d) => {
        if (log === null) return; // Keep reading, or cloudflared would stall on a full pipe.
        log += d;
        // Some addresses have an extra part, such as my-words-here.z1.trycloudflare.com.
        const url = /https:\/\/[a-z0-9]+-[a-z0-9-]+(?:\.[a-z0-9-]+)*\.trycloudflare\.com(?![\w.-])/.exec(log)?.[0];
        if (url && log.includes('Registered tunnel connection')) { log = null; clearTimeout(timer); done(url); }
      });
      link.on('exit', () => done(undefined));
    });
    const told = address
      && await vercel('env add BOOTH_URL -e production --no-sensitive --force --confirm-name BOOTH_URL --yes', address)
      && await vercel('redeploy live-image-screen.vercel.app --environment production');
    connecting = false;
    if (link.exitCode !== null || link.signalCode !== null) return; // Already replaced by a new one.
    say(told ? `The website is connected: ${website}` : 'The website could not be connected yet. Kirdar tries again in a few minutes. The app works on this PC.');
  })();
  return link;
}

if (await up(`${site}/api/status`)) {
  console.log(`Already running at ${site}`);
} else {
  const already = await up(engineUrl);
  console.log(already ? 'AI engine is already on.' : 'Starting the AI engine...');
  keep('The AI engine', startEngine, { check: checkEngine, running: already });
  if (!already) console.log((await waitFor(engineUrl, 120)) ? 'AI engine is on.' : 'The AI engine did not start yet. The page will open, but pictures have to wait for it.');
  const next = path.join(root, 'node_modules', 'next', 'dist', 'bin', 'next');
  if (outdated()) {
    console.log('Preparing the website (only after a change)...');
    if (spawnSync(process.execPath, [next, 'build'], { cwd: root, stdio: 'inherit' }).status) process.exit(1);
  }
  keep('The app', () => spawn(process.execPath, [next, 'start', '-H', '127.0.0.1', '-p', '3200'], { cwd: root, stdio: 'inherit' }), { check: checkSite });
  await waitFor(`${site}/api/status`, 60);
  // A new address needs a new deployment, and Vercel allows a limited number each day, so the waits are longer.
  const calm = { check: checkConnection, every: 30, waits: [5, 60, 300, 900] };
  if (tunnel) keep('The internet connection', () => openTunnel(['run', tunnel]), calm);
  else if (existsSync(path.join(root, '.vercel', 'project.json'))) keep('The internet connection', openTemporaryTunnel, calm);
  console.log(`\nReady: ${site}\nKeep this window open. Close it to stop the app.\n`);
}
if (!process.argv.includes('--no-open')) spawn('cmd', ['/c', 'start', '', site], { stdio: 'ignore' });
