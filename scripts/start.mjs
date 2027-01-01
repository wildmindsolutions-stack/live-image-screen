/** Starts the AI engine (ComfyUI) if needed, then the website, then opens the browser. */
import { spawn, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const comfy = 'D:\\ComfyUI\\ComfyUI_windows_portable';
const engineUrl = 'http://127.0.0.1:8188/api/system_stats';
const site = 'http://localhost:3200';
const up = (url) => fetch(url, { signal: AbortSignal.timeout(2000) }).then((r) => r.ok, () => false);
const waitFor = async (url, seconds) => {
  for (let i = 0; i < seconds; i++) { if (await up(url)) return true; await new Promise((r) => setTimeout(r, 1000)); }
  return false;
};
/** True when a source file changed after the last build, for example a new character. */
const outdated = () => {
  const built = path.join(root, '.next', 'BUILD_ID');
  if (!existsSync(built)) return true;
  const since = statSync(built).mtimeMs;
  return statSync(path.join(root, 'next.config.ts')).mtimeMs > since || ['app', 'components', 'lib'].some((d) =>
    readdirSync(path.join(root, d), { recursive: true }).some((f) => statSync(path.join(root, d, f)).mtimeMs > since));
};
/** Name of this PC's Cloudflare tunnel, from .env.local. Without one, a temporary tunnel is used. */
const envFile = path.join(root, '.env.local');
const tunnel = existsSync(envFile) && /^TUNNEL_NAME=([\w-]+)\s*$/m.exec(readFileSync(envFile, 'utf8'))?.[1];
const cloudflared = 'C:\\Program Files (x86)\\cloudflared\\cloudflared.exe';
const children = [];
const stop = () => { for (const c of children) c.kill(); };
process.on('SIGINT', () => { stop(); process.exit(0); });
process.on('exit', stop);

function openTunnel(args) {
  const link = spawn(cloudflared, ['tunnel', '--no-autoupdate', '--url', 'http://127.0.0.1:3200', ...args], { stdio: ['ignore', 'ignore', 'pipe'] });
  children.push(link);
  link.stderr.resume();
  link.on('error', () => console.log('The internet connection (cloudflared) could not start. The app works on this PC only.'));
  link.on('exit', () => console.log('The internet connection stopped. Close this window and open Start.bat again.'));
  return link;
}

/** Without a fixed address, the tunnel gets a new one at every start, so the website on Vercel has to be told. */
async function openTemporaryTunnel() {
  console.log('Connecting this PC to the website...');
  const link = openTunnel([]);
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
  const vercel = (args, input) => spawnSync(`npx --yes vercel ${args}`, { cwd: root, shell: true, input, encoding: 'utf8', timeout: 180_000 }).status === 0;
  const told = address
    && vercel('env add BOOTH_URL -e production --no-sensitive --force --confirm-name BOOTH_URL --yes', address)
    && vercel('redeploy live-image-screen.vercel.app --environment production');
  console.log(told ? 'The website is connected: https://live-image-screen.vercel.app' : 'The website could not be connected, so it will say the AI computer is offline. The app still works on this PC.');
}

if (await up(`${site}/api/status`)) {
  console.log(`Already running at ${site}`);
} else {
  if (await up(engineUrl)) console.log('AI engine is already on.');
  else {
    console.log('Starting the AI engine...');
    copyFileSync(path.join(root, 'comfy', 'kirdar_face.py'), path.join(comfy, 'ComfyUI', 'custom_nodes', 'kirdar_face.py'));
    children.push(spawn(path.join(comfy, 'python_embeded', 'python.exe'),
      ['-s', 'ComfyUI/main.py', '--windows-standalone-build', '--disable-auto-launch', '--listen', '127.0.0.1', '--port', '8188', '--cache-lru', '40', '--vram-headroom', '3', '--extra-model-paths-config', 'D:\\ComfyUI\\models-path.yaml'],
      { cwd: comfy, stdio: ['ignore', 'ignore', 'ignore'] }));
    console.log((await waitFor(engineUrl, 120)) ? 'AI engine is on.' : 'The AI engine did not start. The page will open, but pictures will not work.');
  }
  const next = path.join(root, 'node_modules', 'next', 'dist', 'bin', 'next');
  if (outdated()) {
    console.log('Preparing the website (only after a change)...');
    if (spawnSync(process.execPath, [next, 'build'], { cwd: root, stdio: 'inherit' }).status) process.exit(1);
  }
  const web = spawn(process.execPath, [next, 'start', '-H', '127.0.0.1', '-p', '3200'], { cwd: root, stdio: 'inherit' });
  children.push(web);
  web.on('exit', (code) => process.exit(code ?? 0));
  await waitFor(`${site}/api/status`, 60);
  if (tunnel) openTunnel(['run', tunnel]);
  else if (existsSync(path.join(root, '.vercel', 'project.json'))) await openTemporaryTunnel();
  console.log(`\nReady: ${site}\nKeep this window open. Close it to stop the app.\n`);
}
if (!process.argv.includes('--no-open')) spawn('cmd', ['/c', 'start', '', site], { stdio: 'ignore' });
