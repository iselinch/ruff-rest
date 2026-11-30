// Live view: listens to /api/live (Server-Sent Events) and draws the state and a movement chart.
const $ = (id) => document.getElementById(id);
let snap = null;
let history = [];
const HISTORY_MS = 5 * 60 * 1000;

function render() {
  if (!snap) return;
  const card = $('state-card');
  const state = snap.state;
  card.className = 'card state ' + state;
  if (state === 'resting') {
    $('state').textContent = 'Resting';
    $('state-note').textContent = snap.warmingUp ? 'Just started, still collecting data…' : 'Little or no movement.';
  } else if (state === 'restless') {
    $('state').textContent = 'Restless';
    $('state-note').textContent = 'Moving about.';
  } else {
    $('state').textContent = snap.messages ? 'Harness offline' : 'No data yet';
    $('state-note').textContent = snap.messages
      ? 'No data from the harness. Silence does not mean the puppy is calm.'
      : 'Turn on the harness unit, or run the simulator.';
  }
  $('activity').textContent = snap.activity ?? '–';
  $('threshold').textContent = snap.thresholdMg;

  const dev = $('device');
  dev.className = 'device ' + (snap.online ? 'online' : snap.messages ? 'offline' : 'unknown');
  $('device-text').textContent = snap.online
    ? `${snap.device} online${snap.source === 'sim' ? ' (simulated)' : ''}`
    : snap.messages ? `${snap.device} offline` : 'Waiting for the harness…';
  drawChart();
}

function tickAge() {
  if (!snap || !snap.lastMessageAt) return;
  const s = Math.max(0, Math.round((Date.now() - snap.lastMessageAt) / 1000));
  $('age').textContent = s < 60 ? `${s} s ago` : `${Math.floor(s / 60)} min ago`;
}

function drawChart() {
  const canvas = $('chart');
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
  // threshold line
  ctx.strokeStyle = color('--muted'); ctx.setLineDash([4, 4]); ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(0, y(threshold)); ctx.lineTo(w, y(threshold)); ctx.stroke();
  ctx.setLineDash([]);
  // one bar per second, coloured by state
  const barW = Math.max(1, w / (HISTORY_MS / 1000) - 0.5);
  for (const p of pts) {
    ctx.fillStyle = color(p.state === 'restless' ? '--restless' : '--rest');
    const top = y(p.activity);
    ctx.fillRect(x(p.t) - barW, top, barW, h - 4 - top + 1);
  }
}

function connect() {
  const es = new EventSource('api/live');
  es.addEventListener('state', (e) => {
    const data = JSON.parse(e.data);
    if (data.history) history = data.history.slice();
    else if (data.online && data.lastMessageAt && (!history.length || history[history.length - 1].t !== data.lastMessageAt)) {
      history.push({ t: data.lastMessageAt, activity: data.activity, state: data.state });
    }
    const cutoff = Date.now() - HISTORY_MS;
    while (history.length && history[0].t < cutoff) history.shift();
    snap = data;
    render();
    tickAge();
  });
  es.onerror = () => { $('device-text').textContent = 'Lost contact with the Pi, retrying…'; };
}

setInterval(() => { tickAge(); if (snap) drawChart(); }, 1000);
window.addEventListener('resize', drawChart);
connect();
