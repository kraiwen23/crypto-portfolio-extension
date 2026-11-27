const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const num = (s) => parseFloat(String(s).replace(/[\s,]/g, '').replace(/^\$/, ''));
let holdings = [];

function pct(v) { return v === null ? '' : (v * 100).toFixed(v < 0.1 ? 1 : 0) + '%'; }
function cls(v) { return v === null ? '' : v >= 0 ? 'up' : 'dn'; }

async function render(prices) {
  const s = summarize(holdings, prices || {});
  $('tot').textContent = holdings.length ? money(s.value) : '$0';
  $('pnl').innerHTML = s.pnl === null ? (holdings.length ? 'Add “Paid $” to see profit/loss' : 'Add your first coin below')
    : `<span class="${cls(s.pnl)}">${s.pnl >= 0 ? '+' : ''}${money(s.pnl)} (${s.cost ? ((s.pnl / s.cost) * 100).toFixed(1) : 0}%)</span> on ${money(s.cost)} invested`;
  $('rows').innerHTML = s.rows.map((r) => `<tr><td><b>${esc(r.sym)}</b><br><span class="sub">${r.qty} × ${r.price ? '$' + fmt(r.price) : '?'}</span></td>
    <td>${r.value === null ? 'n/a' : money(r.value)}</td><td class="${cls(r.pnl)}">${r.pnl === null ? '' : (r.pnl >= 0 ? '+' : '') + money(r.pnl)}</td>
    <td>${pct(r.share)}<div class="bar" style="width:${Math.round((r.share || 0) * 100)}%"></div></td>
    <td><button class="x" data-s="${esc(r.sym)}" title="Remove">✕</button></td></tr>`).join('');
}

async function load() {
  const st = await getHoldings();
  holdings = st.holdings; $('badge').value = st.badge;
  const cached = await chrome.storage.local.get({ lastPrices: {}, lastAt: 0 });
  render(cached.lastPrices);
  if (!holdings.length) return;
  try {
    const p = await portfolioPrices(holdings.map((h) => h.sym));
    render(p); $('upd').textContent = 'Updated ' + new Date().toLocaleTimeString();
    const miss = holdings.filter((h) => !(h.sym in p)).map((h) => h.sym);
    $('err').textContent = miss.length ? 'No USDT market found for: ' + miss.join(', ') : '';
  } catch (e) { $('upd').textContent = 'Offline — showing last known prices'; }
}

async function save() { await chrome.storage.local.set({ holdings }); load(); }

$('f').addEventListener('submit', (e) => {
  e.preventDefault();
  const sym = $('sym').value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const qty = num($('qty').value), cost = num($('cost').value) || 0;
  if (!sym || !(qty > 0)) { $('err').textContent = 'Enter a ticker and a positive amount'; return; }
  const ex = holdings.find((h) => h.sym === sym);
  if (ex) { ex.qty += qty; ex.cost = (ex.cost || 0) + cost; } else holdings.push({ sym, qty, cost });
  $('sym').value = $('qty').value = $('cost').value = '';
  save();
});
$('rows').addEventListener('click', (e) => {
  const s = e.target.dataset && e.target.dataset.s;
  if (s) { holdings = holdings.filter((h) => h.sym !== s); save(); }
});
$('badge').addEventListener('change', () => chrome.storage.local.set({ badge: $('badge').value }));
$('exp').addEventListener('click', (e) => {
  e.preventDefault();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ holdings }, null, 1)], { type: 'application/json' }));
  a.download = 'crypto-portfolio.json'; a.click();
});
load();
