// 818 Digital Agency render worker.
// Downloads a video project from the website, renders it with HyperFrames or Remotion, and uploads the MP4 back.
// Run by .github/workflows/render.yml; can also be run by hand:
//   JOB=12 RUN=job-12-abc123 ENGINE=hyperframes SITE=https://818digitalagency.com EXP=<unix time> RENDER_SECRET=… node render.mjs
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, existsSync, cpSync, rmSync, statSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createHmac } from 'node:crypto';

const env = (k, d = '') => (process.env[k] ?? d).trim();
const JOB = env('JOB'), RUN = env('RUN'), ENGINE = env('ENGINE', 'hyperframes'), SITE = env('SITE').replace(/\/+$/, ''), EXP = env('EXP'), SECRET = env('RENDER_SECRET');
const QUALITY = env('QUALITY', 'standard');
// Local testing only: WORKER_ALLOW_LOCAL_HTTP=1 accepts an http://127.0.0.1 site.
const okSite = SITE.startsWith('https://') || (env('WORKER_ALLOW_LOCAL_HTTP') === '1' && SITE.startsWith('http://127.0.0.1:'));
if (!/^\d+$/.test(JOB) || !/^job-\d+-[a-f0-9]+$/.test(RUN) || !/^\d+$/.test(EXP) || !okSite || !SECRET || !['hyperframes', 'remotion'].includes(ENGINE)) {
  console.error('Missing or invalid JOB, RUN, ENGINE, SITE, EXP or the RENDER_SECRET repository secret.');
  process.exit(2);
}
// Same signatures as the website (VideoRender::sign): HMAC-SHA256 with the shared secret.
const sign = (msg) => createHmac('sha256', SECRET).update(msg).digest('hex');
const BUNDLE = `${SITE}/api/video/bundle/${JOB}?exp=${EXP}&sig=${sign(`bundle:${JOB}:${EXP}`)}`;
const CALLBACK = `${SITE}/api/video/render/${JOB}`;
const TOKEN = sign(`cb:${JOB}:${RUN}`);

const root = resolve('.');
const work = join(root, 'work'), project = join(work, 'project'), out = join(work, 'video.mp4');
const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { stdio: 'inherit', ...opts });

async function report(status, error = '') {
  const form = new FormData();
  form.set('run', RUN); form.set('token', TOKEN); form.set('status', status); form.set('engine', ENGINE);
  if (error) form.set('error', error.slice(0, 900));
  if (status === 'done') form.set('video', new Blob([readFileSync(out)], { type: 'video/mp4' }), 'video.mp4');
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const r = await fetch(CALLBACK, { method: 'POST', body: form });
      const text = await r.text();
      console.log(`Website answered HTTP ${r.status}: ${text.slice(0, 300)}`);
      let ok = r.ok; try { ok = ok && JSON.parse(text).ok !== false; } catch { /* not JSON */ }
      if (ok) return;
      if (r.status >= 400 && r.status < 500 && r.status !== 429) break;
    } catch (e) { console.log(`Upload attempt ${attempt} failed: ${e.message}`); }
    await new Promise((ok) => setTimeout(ok, attempt * 5000));
  }
  throw new Error('Could not send the result to the website.');
}

const MEDIA_HOSTS = () => [new URL(SITE).host, 'shotstack-assets.s3-ap-southeast-2.amazonaws.com'];
async function localizeMedia(file) {
  if (!existsSync(file)) return;
  let html = readFileSync(file, 'utf8');
  const urls = [...new Set([...html.matchAll(/(?:src|poster|href)="(https:\/\/[^"\s]+\.(?:mp4|webm|mov|jpg|jpeg|png|webp|mp3|m4a|wav))"/gi)].map((m) => m[1]))]
    .filter((u) => MEDIA_HOSTS().includes(new URL(u).host));
  mkdirSync(join(project, 'assets', 'remote'), { recursive: true });
  let n = 0;
  for (const u of urls) {
    const name = `assets/remote/${String(++n).padStart(2, '0')}-${new URL(u).pathname.split('/').pop().replace(/[^\w.-]/g, '')}`;
    const r = await fetch(u);
    if (!r.ok) throw new Error(`Could not download ${u} (HTTP ${r.status}).`);
    writeFileSync(join(project, name), Buffer.from(await r.arrayBuffer()));
    html = html.split(u).join(name);
  }
  if (n) { writeFileSync(file, html); console.log(`Downloaded ${n} media file(s) for the project.`); }
}

async function main() {
  rmSync(work, { recursive: true, force: true }); mkdirSync(project, { recursive: true });
  console.log(`Job ${JOB} (${RUN}) with ${ENGINE}`);
  const r = await fetch(BUNDLE);
  if (!r.ok) throw new Error(`Could not download the project (HTTP ${r.status}).`);
  writeFileSync(join(work, 'bundle.zip'), Buffer.from(await r.arrayBuffer()));
  run('unzip', ['-q', '-o', join(work, 'bundle.zip'), '-d', project]);
  for (const f of readdirSync(project, { recursive: true })) if (String(f).includes('..')) throw new Error('Unsafe path in the project.');

  // Footage and music the project links to on the website (/media/…) or on the free music host are downloaded first,
  // so the render never depends on the network mid-way.
  await localizeMedia(join(project, 'index.html'));

  if (ENGINE === 'remotion') {
    // Assets go to remotion's public/ folder; props point at them there.
    const pub = join(root, 'public', 'job'); rmSync(pub, { recursive: true, force: true }); mkdirSync(pub, { recursive: true });
    if (existsSync(join(project, 'assets'))) cpSync(join(project, 'assets'), pub, { recursive: true });
    const props = JSON.parse(readFileSync(join(project, 'props.json'), 'utf8'));
    const local = (p) => (typeof p === 'string' && p.startsWith('assets/') ? 'job/' + p.slice(7) : p);
    props.music = local(props.music); props.scenes = (props.scenes || []).map((s) => ({ ...s, photo: local(s.photo) }));
    writeFileSync(join(work, 'props.json'), JSON.stringify(props));
    run('npx', ['remotion', 'render', 'remotion/index.jsx', 'Short', out, `--props=${join(work, 'props.json')}`, '--codec=h264', '--crf=20', '--log=warn', ...(env('BROWSER_EXECUTABLE') ? [`--browser-executable=${env('BROWSER_EXECUTABLE')}`] : [])]);
  } else {
    run('npx', ['hyperframes', 'lint'], { cwd: project });
    run('npx', ['hyperframes', 'render', '-o', out, '--quality', QUALITY, '--no-browser-gpu'], { cwd: project });
  }
  if (!existsSync(out) || statSync(out).size < 10000) throw new Error('The render produced no video.');
  console.log(`Rendered ${(statSync(out).size / 1048576).toFixed(1)} MB`);
  await report('done');
}

main().catch(async (e) => {
  console.error(e);
  try { await report('failed', String(e && e.message ? e.message : e)); } catch (e2) { console.error(e2.message); }
  process.exit(1);
});
