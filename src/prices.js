// Shared price fetching (used by bg.js and popup.js). Public market data, USDT pairs.

function usdtMap(rows, sym, px, sep) {
  const m = {};
  for (const r of rows) {
    const s = sym(r);
    if (s && s.endsWith(sep + 'USDT') && +px(r) > 0) m[s.slice(0, -(4 + sep.length))] = +px(r);
  }
  return m;
}

async function fetchJSON(url) {
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error(url + ' ' + r.status);
  return r.json();
}

// Returns {SYM: priceUSD} for requested symbols (missing symbols are absent).
async function getPrices(symbols) {
  const want = [...new Set(symbols.map((s) => s.toUpperCase()))];
  if (!want.length) return {};
  try {
    const q = encodeURIComponent(JSON.stringify(want.map((s) => s + 'USDT')));
    const j = await fetchJSON('https://data-api.binance.vision/api/v3/ticker/price?symbols=' + q);
    const m = usdtMap(j, (r) => r.symbol, (r) => r.price, '');
    if (want.every((s) => s in m)) return m;
    throw new Error('missing symbols');
  } catch (e) {
    // Binance rejects the whole request if one symbol is unknown, so fall back to all OKX tickers.
    const j = await fetchJSON('https://www.okx.com/api/v5/market/tickers?instType=SPOT');
    const all = usdtMap(j.data || [], (r) => r.instId, (r) => r.last, '-');
    const m = {};
    for (const s of want) if (s in all) m[s] = all[s];
    return m;
  }
}

function fmt(p) {
  if (p >= 1000) return p.toLocaleString('en-US', { maximumFractionDigits: 0 });
  if (p >= 1) return p.toLocaleString('en-US', { maximumFractionDigits: 2 });
  return p.toPrecision(4);
}

// Portfolio: [{sym, qty, cost}] where cost = total USD paid (optional, 0 = unknown).
async function getHoldings() {
  const s = await chrome.storage.local.get({ holdings: [], badge: 'total' });
  return s;
}

function money(v) {
  const a = Math.abs(v);
  const s = a >= 1000 ? a.toLocaleString('en-US', { maximumFractionDigits: 0 }) : a.toLocaleString('en-US', { maximumFractionDigits: 2 });
  return (v < 0 ? '-$' : '$') + s;
}

function badgeMoney(v) {
  if (v >= 1e6) return (v / 1e6).toFixed(1).replace(/\.0$/, '') + 'M';
  if (v >= 1e4) return Math.round(v / 1000) + 'k';
  if (v >= 1000) return (v / 1000).toFixed(1) + 'k';
  return String(Math.round(v));
}

function summarize(holdings, prices) {
  let value = 0, cost = 0, costKnown = 0;
  const rows = holdings.map((h) => {
    const p = prices[h.sym];
    const v = p ? p * h.qty : null;
    if (v !== null) value += v;
    if (h.cost > 0 && v !== null) { cost += h.cost; costKnown += v; }
    return { ...h, price: p || null, value: v, pnl: h.cost > 0 && v !== null ? v - h.cost : null };
  });
  for (const r of rows) r.share = value > 0 && r.value !== null ? r.value / value : null;
  rows.sort((a, b) => (b.value || 0) - (a.value || 0));
  return { rows, value, cost, pnl: cost > 0 ? costKnown - cost : null };
}

// USDT is the quote currency, so it has no USDT pair: price it at 1.
async function portfolioPrices(syms) {
  const m = await getPrices(syms.filter((s) => s !== 'USDT'));
  if (syms.includes('USDT')) m.USDT = 1;
  return m;
}
