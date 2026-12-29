import { login, accessToken, logout } from '../admin/client.js';
import { web } from './orb-web.js';
const $ = (s) => document.querySelector(s),
  el = (tag, cls = '', value = '') => {
    const e = document.createElement(tag);
    e.className = cls;
    e.textContent = value;
    return e;
  };
const paths = {
  mark: 'M12 2 21 7v10l-9 5-9-5V7z M12 2v20M3 7l18 10M3 17 21 7M12 7l4.5 2.5v5L12 17l-4.5-2.5v-5z',
  pause: 'M8 5v14 M16 5v14',
  play: 'M7 4v16l12-8z',
  right: 'M4 12h16m-6-6 6 6-6 6',
  arrow: 'M5 19 19 5M6 5h13v13',
  exit: 'M10 4H4v16h6m-2-8h13m-5-5 5 5-5 5',
  close: 'M5 5l14 14M5 19 19 5',
  refresh: 'M20 11a8 8 0 1 0-2 6M20 4v7h-7',
  mail: 'M3 5h18v14H3zM3 6l9 7 9-7',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
  eye: 'M2 12Q12-3 22 12 12 27 2 12M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  shield: 'M12 2 4 5v6q0 7 8 11 8-4 8-11V5zM9 12l2 2 4-5',
  plus: 'M5 12h14M12 5v14',
  minus: 'M5 12h14',
  target: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
};
function icon(e) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'),
    path = document.createElementNS(svg.namespaceURI, 'path');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  path.setAttribute('d', paths[e.dataset.icon]);
  svg.append(path);
  e.replaceChildren(svg);
}
const states = { ok: 'Healthy', warn: 'Warning', bad: 'Critical', off: 'Not connected' };
const clock = (at) =>
  new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const date = (at) => (at ? new Date(at).toLocaleString() : 'Unavailable');
const dialog = $('dialog'),
  orb = web(openDetail),
  samples = new Map(),
  messages = [];
const vitals = new Map();
for (const type of ['largest-contentful-paint', 'layout-shift', 'event']) {
  if (!window.PerformanceObserver?.supportedEntryTypes?.includes(type)) continue;
  const observer = new PerformanceObserver((list) => {
    for (const e of list.getEntries()) {
      if (type === 'largest-contentful-paint') vitals.set('LCP', Math.round(e.startTime));
      if (type === 'layout-shift' && !e.hadRecentInput)
        vitals.set('Layout shift', Math.max(vitals.get('Layout shift') || 0, e.value));
      if (type === 'event' && e.interactionId)
        vitals.set('Longest interaction', Math.max(vitals.get('Longest interaction') || 0, e.duration));
    }
  });
  observer.observe({ type, buffered: true, ...(type === 'event' ? { durationThreshold: 16 } : {}) });
}
document.querySelectorAll('[data-icon]').forEach(icon);
new MutationObserver(() => icon($('#motion'))).observe($('#motion'), {
  attributes: true,
  attributeFilter: ['data-icon'],
});
let data,
  busy = false,
  auto = false,
  selected = '',
  last = 0;
const status = (msg, cls = '') => {
  const box = data ? $('#banner') : $('#notice');
  box.hidden = !msg;
  box.textContent = msg;
  box.className = cls;
};
function button(text, fn) {
  const b = el('button', '', text);
  b.type = 'button';
  b.onclick = fn;
  return b;
}
function showDashboard() {
  document.body.classList.remove('locked');
  $('#gate').hidden = $('#home').hidden = true;
  for (const s of ['nav', '#heading', '#lower', '.mapUI', 'aside', '#exit']) $(s).hidden = false;
}
function log(n, what) {
  const e = el('div', 'entry ' + n.state);
  e.append(el('time', '', clock(n.at)), el('span', '', n.name + ' · ' + what));
  $('#log').prepend(e);
  if ($('#log').children.length > 300) $('#log').lastChild.remove();
}
function trend(curr, prev) {
  if (prev == null || curr == null) return '—';
  return curr === prev
    ? '→'
    : typeof curr === 'number' && typeof prev === 'number'
      ? curr > prev
        ? '↑'
        : '↓'
      : 'Δ';
}
function renderList() {
  const filter = $('#filter').value;
  const rows = data.nodes
    .slice(1)
    .filter((n) => !filter || n.state === filter)
    .map((n) => {
      const b = button('', () => openDetail(n.id)),
        prev = samples.get(n.id)?.at(-2);
      b.className = 'system ' + n.state;
      b.append(
        el('span', '', n.name),
        el('span', 'metric', n.metric),
        el('small', 'tone', states[n.state]),
        el('small', '', trend(n.ms, prev?.ms) + '  ' + clock(n.at)),
        el('span', 'chev', '›'),
      );
      return b;
    });
  $('#list').replaceChildren(...(rows.length ? rows : [el('p', '', 'No systems in this state.')]));
}
function render(manual) {
  const { nodes, score, observed, recent } = data,
    core = nodes[0];
  $('#time').textContent = 'Last scan · ' + clock(data.at);
  const issues = nodes
    .slice(1)
    .flatMap((n) => n.alerts.map((a) => ({ ...a, n })))
    .sort((a, b) => Number(b.state === 'bad') - Number(a.state === 'bad'));
  const first = issues[0];
  status('');
  if (first) {
    $('#banner').hidden = false;
    $('#banner').className = first.state;
    $('#banner').replaceChildren(
      ...issues.map((a) => button(a.n.name + ' · ' + a.text, () => openDetail(a.n.id))),
    );
  }
  const counts = Object.keys(states).map((s) =>
    el(
      'span',
      'tone ' + s,
      nodes.slice(1).filter((n) => n.state === s).length + ' ' + (s === 'off' ? 'Offline' : states[s]),
    ),
  );
  $('#legend').replaceChildren(...counts);
  for (const n of nodes) {
    const series = samples.get(n.id) || [],
      prev = series.at(-1);
    if (prev?.at === n.at && prev?.state === n.state) continue;
    log(
      n,
      prev && ['bad', 'warn'].includes(prev.state) && n.state === 'ok'
        ? 'Recovered'
        : states[n.state] + ' · ' + n.metric,
    );
    series.push(n);
    samples.set(n.id, series.slice(-60));
  }
  const added = $('#feed').dataset.last && recent[0]?.at_time && recent[0].at_time > $('#feed').dataset.last;
  $('#feed').dataset.last = recent[0]?.at_time || '';
  $('#feed').replaceChildren(
    ...recent.map((x, i) => {
      const e = el('div', 'pub' + (!i && added ? ' new' : ''));
      e.append(el('b', '', x.title), el('time', '', date(x.at_time)));
      return e;
    }),
  );
  if (added)
    log(
      nodes.find((n) => n.id === 'pdf'),
      'New publication',
    );
  $('#gauge').className = core.state;
  $('#arc').style.strokeDasharray = score + ' 100';
  const from = parseInt($('#number').textContent) || 0,
    start = performance.now();
  function count(t) {
    const f = document.body.classList.contains('still') ? 1 : Math.min(1, (t - start) / 850);
    $('#number').textContent = Math.round(from + (score - from) * (1 - (1 - f) ** 3)) + '%';
    if (f < 1) requestAnimationFrame(count);
  }
  requestAnimationFrame(count);
  $('#verdict').textContent = first
    ? first.state === 'bad'
      ? 'Action needed'
      : 'Review warnings'
    : 'Measured systems healthy';
  $('#coverage').textContent = observed + ' of ' + (nodes.length - 1) + ' systems measured';
  $('#review').textContent = data.message;
  $('#refresh').title = 'Cached results keep their original check times';
  if (first?.state === 'bad' && nodes.find((n) => n.id === 'ai').state === 'ok') {
    $('#banner').prepend(el('strong', '', 'Guardian · ' + data.message.split('\n\n')[0]));
  }
  renderList();
  orb.update(nodes, manual, added);
  if (selected && selected !== 'chat') renderDetail(nodes.find((n) => n.id === selected));
}
async function request(body) {
  const token = await accessToken();
  const res = await fetch('/api/health', {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: 'Bearer ' + token, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
    signal: AbortSignal.timeout(54000),
  });
  if (!res.ok) {
    if ([401, 403].includes(res.status) && data) location.replace('/health');
    throw Object.assign(Error('Request failed'), { status: res.status });
  }
  return res.json();
}
async function load(manual = false, credentials = false) {
  if (busy) return;
  busy = true;
  document.body.classList.add('busy');
  $('#refresh').disabled = $('#signin button.primary').disabled = true;
  if (!data) status('Verifying owner session…', 'accent');
  try {
    if (credentials) {
      await login($('#email').value.trim(), $('#password').value);
      $('#password').value = '';
    }
    if (manual) orb.rescan();
    if (!data) {
      await accessToken();
      status('Inspecting the network…', 'accent');
    }
    data = await request();
    last = Date.now();
    showDashboard();
    render(manual);
  } catch (e) {
    if (e.status === 401 && data) location.replace('/health');
    status(
      e.status === 401 && !credentials
        ? ''
        : e.status === 403
          ? 'Only the designated owner can open this console.'
          : credentials && [400, 401, 422].includes(e.status)
            ? 'Check your email and password.'
            : e.status === 429
              ? 'Too many attempts. Try again later.'
              : data
                ? 'Check interrupted. Last readings may be stale. Retry shortly.'
                : 'Could not verify the session. Check your connection and retry.',
      'bad',
    );
  } finally {
    busy = false;
    document.body.classList.remove('busy');
    $('#refresh').disabled = $('#signin button.primary').disabled = false;
  }
}
function spark(series) {
  const wrap = el('div', 'spark');
  const vals = series.map((n) => n.ms).filter(Number.isFinite);
  if (vals.length < 2) {
    wrap.textContent = vals.length
      ? 'Waiting for a second latency sample.'
      : 'No timed request for this node.';
    return wrap;
  }
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'),
    path = document.createElementNS(svg.namespaceURI, 'path');
  svg.setAttribute('viewBox', '0 0 360 68');
  const max = Math.max(...vals, 1);
  path.setAttribute(
    'd',
    vals
      .map((v, i) => (i ? 'L' : 'M') + (i * 358) / (vals.length - 1) + ' ' + (64 - (v / max) * 58))
      .join(' '),
  );
  svg.append(path);
  wrap.append(svg, el('small', '', 'Response time · peak ' + max + ' ms'));
  return wrap;
}
function renderDetail(n) {
  const root = $('#detail'),
    series = samples.get(n.id),
    prev = series.at(-2),
    checked = series.filter((x) => x.state !== 'off');
  $('#detailTitle').textContent = n.name;
  root.replaceChildren(
    el('strong', 'tone ' + n.state, states[n.state] + ' · ' + n.metric),
    el('p', '', 'Checked ' + date(n.at)),
  );
  for (const a of n.alerts) root.append(el('p', 'tone ' + a.state, a.text));
  if (n.ms != null) root.append(el('p', '', 'Last response · ' + n.ms + ' ms'));
  const uptime = checked.length
    ? Math.round((100 * checked.filter((x) => x.state !== 'bad').length) / checked.length) + '%'
    : 'Unavailable';
  root.append(
    el('div', 'label', 'Session availability · ' + uptime + ' · ' + checked.length + ' samples'),
    spark(series),
  );
  const readings = [...n.rows];
  if (n.id === 'site') {
    const nav = performance.getEntriesByType('navigation')[0];
    if (nav?.loadEventEnd)
      readings.push({
        k: 'Console page load',
        v: Math.round(nav.loadEventEnd) + ' ms',
        goal: 'This device · /health',
        state: 'ok',
      });
    for (const [k, value] of vitals) {
      const limit = k === 'LCP' ? 2500 : k === 'Layout shift' ? 0.1 : 200,
        unit = k === 'Layout shift' ? '' : ' ms';
      readings.push({
        k: 'Console ' + k,
        v: Number(value.toFixed(3)) + unit,
        goal: 'This tab · ≤ ' + limit + unit,
        state: value > limit ? 'warn' : 'ok',
      });
    }
  }
  for (const r of readings) {
    const box = el('div', 'reading ' + r.state),
      left = el('div'),
      value = el('strong', 'tone', String(r.v));
    left.append(el('b', '', r.k), el('small', '', r.goal));
    if (r.ratio != null) {
      const ring = el('i', 'ring');
      ring.style.setProperty('--fill', Math.min(100, 100 * r.ratio) + '%');
      value.prepend(ring);
    }
    box.append(left, value, el('small', '', trend(r.v, prev?.rows.find((x) => x.k === r.k)?.v)));
    root.append(box);
  }
  root.append(el('h3', '', 'Session errors'));
  const errors = series.flatMap((x) =>
    x.alerts.map((a) => el('p', 'tone ' + a.state, clock(x.at) + ' · ' + a.text)),
  );
  root.append(...(errors.length ? errors.reverse() : [el('p', '', 'No recorded errors in this session.')]));
  if (n.id === 'ai') root.append(button('Ask the Guardian', chat));
}
function openDetail(id) {
  selected = id;
  orb.visit(id);
  renderDetail(data.nodes.find((n) => n.id === id));
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
function chat() {
  selected = 'chat';
  orb.visit('ai');
  $('#detailTitle').textContent = 'AI Guardian';
  const root = $('#detail'),
    history = el('div', 'messages'),
    form = el('form', 'compose'),
    input = el('input');
  input.placeholder = 'Ask about a system…';
  input.maxLength = 300;
  input.required = true;
  input.setAttribute('aria-label', 'Health question');
  const send = el('button', 'primary', 'Ask'),
    daily = button('Daily summary', () => answer(true));
  form.append(input, send);
  history.append(el('p', 'reply', data.message), ...messages);
  root.replaceChildren(
    el('p', '', 'Ask in English or Hinglish. Only metric names and aggregate signals go to Groq.'),
    daily,
    history,
    form,
  );
  async function answer(summary) {
    if (send.disabled) return;
    const question = summary ? '' : input.value.trim();
    if (!summary && !question) return;
    const q = el('p', 'question', summary ? 'Daily summary' : question),
      a = el('p', 'reply', 'Checking…');
    history.append(q, a);
    messages.push(q, a);
    input.value = '';
    daily.disabled = send.disabled = true;
    try {
      a.textContent = (await request({ question, daily: summary })).message;
    } catch {
      a.textContent = 'AI Guardian offline. Try again later.';
    } finally {
      daily.disabled = send.disabled = false;
      dialog.scrollTop = dialog.scrollHeight;
    }
  }
  form.onsubmit = (e) => {
    e.preventDefault();
    answer(false);
  };
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
$('#signin').onsubmit = (e) => {
  e.preventDefault();
  load(false, true);
};
$('#show').onclick = () => {
  const f = $('#password');
  f.type = f.type === 'text' ? 'password' : 'text';
  $('#show').setAttribute('aria-label', f.type === 'text' ? 'Hide password' : 'Show password');
};
$('#exit').onclick = async () => {
  document.body.style.visibility = 'hidden';
  await logout().catch(() => {});
  location.replace('/health');
};
$('#refresh').onclick = () => load(true);
$('#auto').onclick = () => {
  $('#auto').setAttribute('aria-checked', String((auto = !auto)));
};
$('#filter').onchange = renderList;
$('#ask').onclick = chat;
$('#close').onclick = () => dialog.close();
dialog.onclose = () => {
  selected = '';
  orb.visit(null);
};
dialog.onclick = (e) => {
  if (e.target === dialog && e.clientX < dialog.getBoundingClientRect().left) dialog.close();
};
const refresh = () => {
  if (data && auto && !document.hidden && Date.now() - last >= 300000) load();
};
setInterval(refresh, 15000);
document.addEventListener('visibilitychange', refresh);
window.addEventListener('pageshow', (e) => {
  if (e.persisted) location.reload();
});
load();
