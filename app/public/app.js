// The app: Home, While away, Report and History screens, driven by /api/live (Server-Sent Events).
const $ = (id) => document.getElementById(id);
const $$ = (sel) => document.querySelectorAll(sel);
let snap = null;
let history = [];
const HISTORY_MS = 5 * 60 * 1000;

// ---------- formatting ----------
function duration(sec) {
  if (sec === null || sec === undefined) return '–';
  sec = Math.max(0, Math.round(sec));
  if (sec < 60) return `${sec} s`;
  const m = Math.floor(sec / 60);
  if (m < 60) return `${m} min${sec % 60 && m < 10 ? ` ${sec % 60} s` : ''}`;
  return `${Math.floor(m / 60)} h ${m % 60} min`;
}
const clock = (ms) => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const day = (ms) => new Date(ms).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
const TIP_TITLE = { longer: 'Try a little longer next time', same: 'Repeat the same length', shorter: 'Go shorter next time', unknown: 'No suggestion this time' };
const TIP_PILL = { longer: 'Longer', same: 'Same', shorter: 'Shorter', unknown: 'Not enough data' };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// ---------- access key (docs/api.md, "Access key") ----------
// Kept in this browser only. Opening the page once as ...?key=<key> also stores it.
const store = {
  get: () => { try { return localStorage.getItem('apiKey') ?? ''; } catch { return ''; } },
  set: (v) => { try { localStorage.setItem('apiKey', v); } catch { /* private mode: key lasts until reload */ } },
};
let apiKey = store.get();
{
  const params = new URLSearchParams(location.search);
  if (params.get('key')) {
    apiKey = params.get('key');
    store.set(apiKey);
    window.history.replaceState(null, '', location.pathname + location.hash); // keep the key out of the address bar
  }
}

function askForKey(wrong) {
  $('key-card').hidden = false;
  $('device-text').textContent = 'The Pi needs its access key';
  $('key-error').textContent = wrong ? 'That access key did not work. Check it and try again.' : '';
  $('key-input').focus();
}

$('key-card').addEventListener('submit', (e) => {
  e.preventDefault();
  apiKey = $('key-input').value.trim();
  store.set(apiKey);
  $('key-card').hidden = true;
  $('key-input').value = '';
  connect();
  route();
});

async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(apiKey && { 'X-Api-Key': apiKey }) };
  const res = await fetch('api/' + path, { ...options, headers });
  const body = await res.json().catch(() => ({}));
  if (res.status === 401) askForKey(!!apiKey);
  if (!res.ok) throw Object.assign(new Error(body.error || `HTTP ${res.status}`), { status: res.status, body });
  return body;
}

// ---------- routing ----------
function route() {
  const [, view = '', id] = location.hash.split('/');
  // While a session runs, Home becomes the "While away" screen
  const name = view === '' ? (snap?.session ? 'away' : 'home') : view;
  for (const v of $$('.view')) v.hidden = v.id !== 'view-' + name;
  if (!$('view-' + name)) { $('view-home').hidden = false; }
  $('footer-note').hidden = name === 'report'; // the report has its own disclaimer
  if (name === 'report') loadReport(Number(id));
  if (name === 'history') loadHistory();
  renderLive();
}
window.addEventListener('hashchange', route);

// ---------- live parts ----------
function renderLive() {
  if (!snap) return;
  const state = snap.state;
  for (const card of $$('[data-state-card]')) card.className = 'card state ' + state;
  for (const w of $$('[data-state-word]')) {
    w.textContent = state === 'resting' ? 'Resting' : state === 'restless' ? 'Restless' : snap.messages ? 'Harness offline' : 'No data yet';
  }
  for (const n of $$('[data-state-note]')) {
    n.textContent = state === 'resting' ? (snap.warmingUp ? 'Just started, still collecting data…' : 'Little or no movement.')
      : state === 'restless' ? 'Moving about.'
      : snap.messages ? 'No data from the harness. Silence does not mean the puppy is calm.'
      : 'Turn on the harness unit, or run the simulator.';
  }
  const dev = $('device');
  dev.className = 'device ' + (snap.online ? 'online' : snap.messages ? 'offline' : 'unknown');
  $('device-text').textContent = snap.online
    ? `Harness online${snap.source === 'sim' ? ' (simulated)' : ''}`
    : snap.messages ? 'Harness offline' : 'Waiting for the harness…';
  $('threshold').textContent = snap.thresholdMg;

  // Home
  const last = snap.lastSession;
  $('last-tip').hidden = !last;
  $('history-link').hidden = !!last;
  if (last) {
    $('last-tip-text').textContent = `${TIP_TITLE[last.tip] ?? ''}. ${duration(last.durationSeconds)} on ${day(last.startedAt)}.`;
    $('last-tip-link').href = `#/report/${last.id}`;
  }

  // While away
  const s = snap.session;
  if (s) {
    $('alert-banner').hidden = !s.alerts;
    $('settled').textContent = s.settled ? 'Yes' : 'Not yet';
    $('episodes').textContent = s.restlessEpisodes;
    tick();
  }
  drawChart();
}

function tick() {
  const s = snap?.session;
  if (!s) return;
  const now = Date.now();
  $('away-for').textContent = duration((now - s.startedAt) / 1000) + (s.plannedMinutes ? ` / ${s.plannedMinutes} min` : '');
  $('since-restless').textContent = s.restlessRunSeconds >= 1 && snap.state === 'restless' ? 'Now'
    : s.lastRestlessAt ? `${duration((now - s.lastRestlessAt) / 1000)} ago` : 'None yet';
}

function drawChart() {
  const canvas = $('chart');
  if (!snap || canvas.offsetParent === null) return;
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  canvas.width = w * dpr; canvas.height = h * dpr;
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  const css = getComputedStyle(document.documentElement);
  const color = (v) => css.getPropertyValue(v).trim();
  const now = Date.now();
  const pts = history.filter((p) => now - p.t <= HISTORY_MS);
  const threshold = snap.thresholdMg;
  const maxY = Math.max(threshold * 2, ...pts.map((p) => p.activity)) * 1.1;
  const x = (t) => w - ((now - t) / HISTORY_MS) * w;
  const y = (v) => h - 4 - (v / maxY) * (h - 8);
  ctx.clearRect(0, 0, w, h);
  ctx.strokeStyle = color('--muted'); ctx.setLineDash([4, 4]); ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(0, y(threshold)); ctx.lineTo(w, y(threshold)); ctx.stroke();
  ctx.setLineDash([]);
  const barW = Math.max(1, w / (HISTORY_MS / 1000) - 0.5);
  for (const p of pts) {
    ctx.fillStyle = color(p.state === 'restless' ? '--restless' : '--rest');
    const top = Math.min(y(p.activity), h - 6);
    ctx.fillRect(x(p.t) - barW, top, barW, h - 4 - top + 1);
  }
}

// ---------- buttons ----------
$('leave').addEventListener('click', async () => {
  $('leave').disabled = true;
  $('leave-error').textContent = '';
  try {
    const planned = $('planned').value ? Number($('planned').value) : null;
    await api('sessions/start', { method: 'POST', body: JSON.stringify({ plannedMinutes: planned }) });
    location.hash = '#/';
  } catch (e) {
    $('leave-error').textContent = e.status === 409 ? 'A session is already running.' : `Could not start: ${e.message}`;
  } finally {
    $('leave').disabled = false;
  }
});

$('home').addEventListener('click', async () => {
  const s = snap?.session;
  if (!s) return;
  $('home').disabled = true;
  $('home-error').textContent = '';
  try {
    const report = await api(`sessions/${s.id}/end`, { method: 'POST' });
    location.hash = `#/report/${report.id}`;
  } catch (e) {
    $('home-error').textContent = `Could not end the session: ${e.message}`;
  } finally {
    $('home').disabled = false;
  }
});

// ---------- report ----------
async function loadReport(id) {
  $('report-facts').innerHTML = '';
  $('report-timeline').innerHTML = '';
  let r;
  try { r = await api(`sessions/${id}`); } catch { $('report-title').textContent = 'Report not found'; $('report-tip').innerHTML = ''; return; }
  if (r.active) { location.hash = '#/'; return; }
  $('report-title').textContent = `${day(r.startedAt)}, ${clock(r.startedAt)}–${clock(r.endedAt)}`;
  $('report-tip').innerHTML = `<h2>${esc(TIP_TITLE[r.tip] ?? '')}</h2><p>${esc(r.tipReason ?? '')}</p>`;
  const facts = [
    ['Away for', duration(r.durationSeconds) + (r.plannedMinutes ? ` (planned ${r.plannedMinutes} min)` : '')],
    ['Time to settle', r.settleSeconds === null ? 'Did not settle' : r.settleSeconds === 0 ? 'Calm from the start' : duration(r.settleSeconds)],
    ['Restless spells', r.restlessEpisodes],
    ['Restless in total', duration(r.restlessSeconds)],
    ['Longest calm stretch', duration(r.longestCalmSeconds)],
  ];
  if (r.offlineSeconds >= 10) facts.push(['No data from the harness', duration(r.offlineSeconds)]);
  if (r.alertCount) facts.push(['Alerts', `${r.alertCount} (first at ${clock(r.alertSentAt)})`]);
  $('report-facts').innerHTML = facts.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('');

  // One bar per minute from start to end; restless share fills from the bottom; grey = no data
  const byMinute = new Map(r.timeline.map((m) => [m.minuteStart, m]));
  const first = Math.floor(r.startedAt / 60000) * 60000;
  const bars = [];
  for (let t = first; t < r.endedAt; t += 60000) {
    const m = byMinute.get(t);
    if (!m || !m.dataSeconds) { bars.push(`<span title="${clock(t)}: no data"></span>`); continue; }
    const pct = Math.round((m.restlessSeconds / m.dataSeconds) * 100);
    bars.push(`<span class="has-data" title="${clock(t)}: restless ${m.restlessSeconds} s of ${m.dataSeconds} s"><i style="height:${pct}%"></i></span>`);
  }
  $('report-timeline').innerHTML = bars.join('');
}

// ---------- history ----------
async function loadHistory() {
  const list = await api('sessions').catch(() => []);
  $('history-empty').hidden = list.length > 0;
  $('history-list').innerHTML = list.map((s) => {
    const active = s.endedAt === null;
    const settle = active ? 'Running now' : s.settleSeconds === null ? 'did not settle' : s.settleSeconds === 0 ? 'calm from the start' : `settled after ${duration(s.settleSeconds)}`;
    return `<li><a href="${active ? '#/' : `#/report/${s.id}`}">
      <span><span class="when">${esc(day(s.startedAt))}, ${esc(clock(s.startedAt))}</span><br>
      <span class="meta">${active ? '' : esc(duration(s.durationSeconds)) + ', '}${esc(settle)}</span></span>
      <span class="pill ${active ? 'active' : esc(s.tip)}">${active ? 'Away' : esc(TIP_PILL[s.tip] ?? '')}</span></a></li>`;
  }).join('');
}

// ---------- live stream ----------
let es = null;
function connect() {
  es?.close();
  // EventSource cannot send headers, so the key goes in the query string here
  es = new EventSource('api/live' + (apiKey ? '?key=' + encodeURIComponent(apiKey) : ''));
  es.addEventListener('state', (e) => {
    const data = JSON.parse(e.data);
    if (data.history) history = data.history.slice();
    else if (data.online && data.lastMessageAt && (!history.length || history.at(-1).t !== data.lastMessageAt)) {
      history.push({ t: data.lastMessageAt, activity: data.activity, state: data.state });
    }
    const cutoff = Date.now() - HISTORY_MS;
    while (history.length && history[0].t < cutoff) history.shift();
    const hadSession = !!snap?.session;
    snap = data;
    // Session started or ended (maybe on another phone): re-route the home screen
    if (hadSession !== !!snap.session && (location.hash === '' || location.hash === '#/')) route();
    else renderLive();
  });
  es.onerror = () => {
    $('device-text').textContent = 'Lost contact with the Pi, retrying…';
    // A wrong key also ends up here: ask the API why, and stop retrying if it is the key
    api('state').catch((err) => { if (err.status === 401) es.close(); });
  };
}

setInterval(() => { tick(); drawChart(); }, 1000);
window.addEventListener('resize', drawChart);
connect();
route();
