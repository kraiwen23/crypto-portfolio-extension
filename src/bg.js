if (typeof importScripts === 'function' && typeof getPrices === 'undefined') importScripts('prices.js');

async function refresh() {
  try {
    const { holdings, badge } = await getHoldings();
    if (!holdings.length) { chrome.action.setBadgeText({ text: '' }); return; }
    const prices = await portfolioPrices(holdings.map((h) => h.sym));
    const s = summarize(holdings, prices);
    let text = badgeMoney(s.value), color = '#1f6feb';
    if (badge === 'pnl' && s.pnl !== null) {
      text = (s.pnl >= 0 ? '+' : '-') + badgeMoney(Math.abs(s.pnl));
      color = s.pnl >= 0 ? '#1a7f37' : '#cf222e';
    }
    chrome.action.setBadgeText({ text: text.slice(0, 5) });
    chrome.action.setBadgeBackgroundColor({ color });
    chrome.action.setTitle({ title: 'Portfolio: ' + money(s.value) + (s.pnl !== null ? ' (P/L ' + money(s.pnl) + ')' : '') });
    await chrome.storage.local.set({ lastPrices: prices, lastAt: Date.now() });
  } catch (e) { /* offline — keep last badge */ }
}

chrome.runtime.onInstalled.addListener(() => { chrome.alarms.create('r', { periodInMinutes: 5 }); refresh(); });
chrome.runtime.onStartup.addListener(() => { chrome.alarms.create('r', { periodInMinutes: 5 }); refresh(); });
chrome.alarms.onAlarm.addListener(refresh);
chrome.storage.onChanged.addListener((c) => { if (c.holdings || c.badge) refresh(); });
