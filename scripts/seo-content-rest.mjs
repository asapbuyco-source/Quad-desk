const toolBase = {
  sectionLabel: 'Tools',
  sectionPath: '/tools',
  schema: 'WebPage',
};

export const toolsPages = [
  {
    ...toolBase,
    slug: 'funding-rate-calculator',
    title: 'Funding rate calculator: cost, income and APR | Quant Desk',
    description: 'Free crypto funding rate calculator. Enter position size and funding rate to estimate the payment per interval, per day, over a holding period and annualised.',
    h1: 'Funding rate calculator',
    lead: 'Estimate what a funding rate costs or pays. Enter the position, the rate per interval and how long you plan to hold.',
    calculator: `<div class="tool">
  <div><label>Position size (USD)</label><input id="pos" type="number" min="0" step="any" value="10000" /></div>
  <div><label>Funding rate per interval (%)</label><input id="rate" type="number" step="any" value="0.01" /></div>
  <div><label>Intervals per day</label><input id="intervals" type="number" min="1" step="1" value="3" /></div>
  <div><label>Days held</label><input id="days" type="number" min="1" step="1" value="7" /></div>
  <div class="full"><label>Side</label><select id="side"><option value="long">Long (pays positive funding)</option><option value="short">Short (receives positive funding)</option></select></div>
  <div class="out">
    <div class="cell"><div class="k">Per interval</div><div class="v" id="oInterval">—</div></div>
    <div class="cell"><div class="k">Per day</div><div class="v" id="oDay">—</div></div>
    <div class="cell"><div class="k">Holding period</div><div class="v" id="oTotal">—</div></div>
    <div class="cell"><div class="k">Annualised</div><div class="v" id="oApr">—</div></div>
  </div>
  <div class="full warn">Positive funding means longs pay shorts. Negative funding means shorts pay longs. This calculator ignores fees, price movement and rate changes.</div>
</div>`,
    script: `<script>
  const $ = id => document.getElementById(id);
  const money = v => (v < 0 ? '-$' : '$') + Math.abs(v).toLocaleString(undefined,{maximumFractionDigits:2});
  function calc(){
    const pos=+$('pos').value||0, rate=(+$('rate').value||0)/100, n=Math.max(1,+$('intervals').value||1), days=Math.max(1,+$('days').value||1);
    const sign = $('side').value === 'long' ? -1 : 1;
    const per = pos*rate*sign;
    $('oInterval').textContent = money(per);
    $('oDay').textContent = money(per*n);
    $('oTotal').textContent = money(per*n*days);
    $('oApr').textContent = (rate*sign*n*365*100).toFixed(2)+'%';
  }
  document.querySelectorAll('#pos,#rate,#intervals,#days,#side').forEach(el=>el.addEventListener('input',calc));
  calc();
</script>`,
    sections: [
      { h: 'The formula', body: '<div class="formula">payment = position size × funding rate<br/>daily = payment × intervals per day<br/>APR = rate × intervals per day × 365</div><p>Use the raw rate for the payment and the annualised number only for comparison. A 0.01% rate every eight hours is about 10.95% annualised, before fees.</p>' },
      { h: 'Why the side matters', body: '<p>Positive funding is a cost to longs and income to shorts. Negative funding reverses that. Flip the side selector to see the sign change. The calculator uses the same number with the opposite sign.</p>' },
      { h: 'What it leaves out', body: '<p>Funding changes. Prices move. Fees, slippage and borrow costs are separate. A positive carry can be wiped out by a basis move or a liquidation on the other leg.</p>' },
    ],
    faqs: [
      { q: 'How do I annualise a funding rate?', a: 'Multiply the per-interval rate by the number of intervals per day, then by 365. The calculator does this automatically.' },
      { q: 'Is funding paid every 8 hours?', a: 'Most major perpetual venues settle every 8 hours, but intervals vary. Check the contract.' },
      { q: 'Does this include fees?', a: 'No. Add exchange fees, slippage and any borrow cost separately.' },
    ],
    related: [{ href: '/tools/funding-arb', label: 'Funding arbitrage' }, { href: '/learn/funding-rate-explained', label: 'Funding explained' }, { href: '/features/cross-exchange-funding', label: 'Cross-exchange funding' }],
  },
  {
    ...toolBase,
    slug: 'basis-calculator',
    title: 'Basis calculator: spot vs futures premium | Quant Desk',
    description: 'Calculate crypto basis, annualised basis and the implied carry between spot and futures or perpetuals. Free calculator with worked examples.',
    h1: 'Basis calculator',
    lead: 'Basis is the gap between a derivative and spot. Enter both prices to see the percentage and annualised premium.',
    calculator: `<div class="tool">
  <div><label>Spot price</label><input id="spot" type="number" min="0" step="any" value="60000" /></div>
  <div><label>Futures or perp price</label><input id="fut" type="number" min="0" step="any" value="60600" /></div>
  <div><label>Days to expiry (0 for perp)</label><input id="days" type="number" min="0" step="1" value="30" /></div>
  <div><label>Contract multiplier (optional)</label><input id="mult" type="number" min="0" step="any" value="1" /></div>
  <div class="out">
    <div class="cell"><div class="k">Basis</div><div class="v" id="oBasis">—</div></div>
    <div class="cell"><div class="k">Basis %</div><div class="v" id="oPct">—</div></div>
    <div class="cell"><div class="k">Annualised</div><div class="v" id="oApr">—</div></div>
  </div>
  <div class="full warn">A positive basis means the derivative trades above spot. Negative means below. This is a price relationship, not a guaranteed arbitrage.</div>
</div>`,
    script: `<script>
  const $ = id => document.getElementById(id);
  function calc(){
    const spot=+$('spot').value||0, fut=+$('fut').value||0, days=+$('days').value||0, mult=+$('mult').value||1;
    const diff=(fut-spot)*mult, pct=spot>0?diff/spot*100:0;
    $('oBasis').textContent=(diff>=0?'+':'')+diff.toFixed(2);
    $('oPct').textContent=(pct>=0?'+':'')+pct.toFixed(3)+'%';
    $('oApr').textContent=days>0?((Math.pow(1+pct/100,365/days)-1)*100).toFixed(2)+'%':'—';
  }
  document.querySelectorAll('#spot,#fut,#days,#mult').forEach(el=>el.addEventListener('input',calc));
  calc();
</script>`,
    sections: [
      { h: 'The formula', body: '<div class="formula">basis = futures − spot<br/>basis % = basis / spot × 100<br/>annualised = (1 + basis%)^(365 / days) − 1</div><p>For a perpetual there is no expiry, so treat the annualised field as unavailable and use funding instead.</p>' },
      { h: 'What basis tells you', body: '<p>Positive basis often means leveraged longs are paying for exposure. Negative basis can signal stress or heavy hedging. The sign matters less than the trend and the funding that sits beside it.</p>' },
      { h: 'Carry is not free', body: '<p>A cash-and-carry trade needs both legs, margin, fees and a plan for convergence. The basis can widen before it narrows, and the short leg can be liquidated.</p>' },
    ],
    faqs: [
      { q: 'What is annualised basis?', a: 'The basis converted to a yearly percentage, so contracts with different expiries can be compared.' },
      { q: 'Can basis be negative?', a: 'Yes. It means the derivative trades below spot, often during stress or heavy hedging.' },
      { q: 'Is basis the same as funding?', a: 'No. Basis is a price gap; funding is a periodic payment. They influence each other but are not the same.' },
    ],
    related: [{ href: '/learn/what-is-basis', label: 'What is basis?' }, { href: '/features/cross-exchange-funding', label: 'Funding rates' }, { href: '/learn/perpetual-vs-spot', label: 'Perpetual vs spot' }],
  },
  {
    ...toolBase,
    slug: 'risk-reward-calculator',
    title: 'Risk/reward calculator for crypto trades | Quant Desk',
    description: 'Calculate risk/reward, position size, risk amount and reward at target. A simple risk-first calculator for crypto trades.',
    h1: 'Risk/reward calculator',
    lead: 'Set the stop and target first, then let the calculator show the risk, reward and position size.',
    calculator: `<div class="tool">
  <div><label>Account size (USD)</label><input id="acc" type="number" min="0" step="any" value="10000" /></div>
  <div><label>Risk per trade (%)</label><input id="risk" type="number" min="0" step="any" value="1" /></div>
  <div><label>Entry price</label><input id="entry" type="number" min="0" step="any" value="60000" /></div>
  <div><label>Stop price</label><input id="stop" type="number" min="0" step="any" value="59000" /></div>
  <div class="full"><label>Target price</label><input id="target" type="number" min="0" step="any" value="62500" /></div>
  <div class="out">
    <div class="cell"><div class="k">Risk amount</div><div class="v" id="oRisk">—</div></div>
    <div class="cell"><div class="k">Reward at target</div><div class="v" id="oReward">—</div></div>
    <div class="cell"><div class="k">R:R</div><div class="v" id="oRR">—</div></div>
    <div class="cell"><div class="k">Position size</div><div class="v" id="oSize">—</div></div>
  </div>
  <div class="full warn">Assumes linear payoff and no fees, funding or slippage. Not investment advice.</div>
</div>`,
    script: `<script>
  const $ = id => document.getElementById(id);
  const money = v => '$' + Math.abs(v).toLocaleString(undefined,{maximumFractionDigits:2});
  function calc(){
    const acc=+$('acc').value||0, riskPct=(+$('risk').value||0)/100;
    const entry=+$('entry').value||0, stop=+$('stop').value||0, target=+$('target').value||0;
    const riskAmt=acc*riskPct, perUnit=Math.abs(entry-stop), rewardPer=Math.abs(target-entry);
    const rr=perUnit>0?rewardPer/perUnit:0, size=perUnit>0?riskAmt/perUnit:0;
    $('oRisk').textContent=money(riskAmt);
    $('oReward').textContent=money(size*rewardPer);
    $('oRR').textContent=rr>0?rr.toFixed(2)+':1':'—';
    $('oSize').textContent=size.toLocaleString(undefined,{maximumFractionDigits:4});
  }
  document.querySelectorAll('#acc,#risk,#entry,#stop,#target').forEach(el=>el.addEventListener('input',calc));
  calc();
</script>`,
    sections: [
      { h: 'Risk first, size second', body: '<p>The stop distance decides the position size. If the stop is 1% away, the same dollar risk buys a larger position than if the stop is 5% away. Leverage changes margin, not the loss at the stop.</p>' },
      { h: 'What a good R:R is', body: '<p>A higher R:R is not automatically better. A 3:1 setup that rarely reaches target can be worse than a 1.5:1 setup with a higher hit rate. Track expectancy, not the ratio alone.</p>' },
      { h: 'Use the stop outside the noise', body: '<p>Set the stop outside normal volatility, not at a round number because it feels clean. The liquidation calculator and ATR context help with distance.</p>' },
    ],
    faqs: [
      { q: 'How is R:R calculated?', a: 'Reward per unit divided by risk per unit. If entry is 100, stop 95 and target 115, the R:R is 3:1.' },
      { q: 'Does leverage change risk?', a: 'No. Leverage changes margin. The loss at the stop is set by position size and stop distance.' },
      { q: 'What is a good win rate for 2:1?', a: 'At 2:1, you need more than 33% before fees to break even. Use your own data.' },
    ],
    related: [{ href: '/tools/position-size', label: 'Position size calculator' }, { href: '/tools/liq-calc', label: 'Liquidation calculator' }, { href: '/learn/what-is-basis', label: 'Basis and carry' }],
  },
];

export const developerPages = [
  {
    slug: 'funding-rates',
    title: 'Funding rates API: cross-venue data | Quant Desk',
    description: 'Quant Desk funding data API documentation: fields, venues, cadence, example request and response. Private beta.',
    h1: 'Funding rates API',
    lead: 'Cross-venue funding data for Binance, Bybit, OKX and Hyperliquid, with source and timestamp fields.',
    sections: [
      { h: 'Endpoint', body: '<pre>GET /funding-history?symbol=BTCUSDT&amp;limit=42</pre><p>Returns the recent funding history plus the latest rate and accumulated percentage. The endpoint is public today; authenticated API keys are part of the private beta.</p>' },
      { h: 'Example response', body: '<pre>{\n  "symbol": "BTCUSDT",\n  "history": [\n    { "t": 1796529600000, "rate": 0.00012 }\n  ],\n  "latest": { "rate": 0.00012 },\n  "accumulated_pct": 0.084\n}</pre>' },
      { h: 'Fields', body: '<table><tr><th>Field</th><th>Meaning</th></tr><tr><td>t</td><td>Funding timestamp in milliseconds.</td></tr><tr><td>rate</td><td>Funding rate as a decimal. 0.0001 = 0.01%.</td></tr><tr><td>accumulated_pct</td><td>Sum of the returned rates, in percent.</td></tr></table>' },
    ],
    faqs: [
      { q: 'Is the API public?', a: 'Market reads are public today. Authenticated API keys and higher limits are in private beta.' },
      { q: 'Which venues are covered?', a: 'Binance USD-M, Bybit linear, OKX swap and Hyperliquid, depending on the endpoint.' },
      { q: 'How often is it updated?', a: 'Funding updates on the venue schedule. Check the timestamp in each response.' },
    ],
    related: [{ href: '/api', label: 'API overview' }, { href: '/features/cross-exchange-funding', label: 'Funding feature' }, { href: '/developers/liquidations', label: 'Liquidations API' }],
  },
  {
    slug: 'liquidations',
    title: 'Liquidations API: forced orders and clusters | Quant Desk',
    description: 'Quant Desk liquidations API documentation: totals, clusters, timestamps and example requests. Private beta.',
    h1: 'Liquidations API',
    lead: 'Forced-order data grouped by price and time, with long/short totals and venue context.',
    sections: [
      { h: 'Endpoint', body: '<pre>GET /liquidations?symbol=BTCUSDT&amp;minutes=1440&amp;limit=1</pre><p>Returns the buffer totals and the clustered rows used by the liquidation board.</p>' },
      { h: 'Example response', body: '<pre>{\n  "symbol": "BTCUSDT",\n  "totals": {\n    "long_usd": 2289494593,\n    "short_usd": 5789880702,\n    "count": 6000\n  }\n}</pre>' },
      { h: 'Caveats', body: '<p>Liquidation prints are venue-reported and can be delayed or incomplete. The remaining leverage is modelled, not published by the exchange. Always label estimates as estimates.</p>' },
    ],
    faqs: [
      { q: 'Does this include every liquidation?', a: 'It includes the public forced-order stream the venue exposes. Some venues batch or omit prints.' },
      { q: 'Are the levels historical?', a: 'The endpoint returns the recent buffer and clusters. Historical depth depends on the current retention window.' },
      { q: 'Can I use this for a trading bot?', a: 'API access is private beta. Contact us with the venues and cadence you need.' },
    ],
    related: [{ href: '/api', label: 'API overview' }, { href: '/features/crypto-liquidation-heatmap', label: 'Liquidation feature' }, { href: '/developers/funding-rates', label: 'Funding API' }],
  },
  {
    slug: 'open-interest',
    title: 'Open interest API: cross-venue OI | Quant Desk',
    description: 'Quant Desk open interest API documentation: venue fields, timestamps, example requests and caveats. Private beta.',
    h1: 'Open interest API',
    lead: 'Cross-venue open interest with venue labels and timestamps, designed for comparison rather than a single blended number.',
    sections: [
      { h: 'Endpoint', body: '<pre>GET /oi-leaderboard</pre><p>Returns the current OI leaderboard across covered venues. Symbol-level OI is available through the futures endpoints.</p>' },
      { h: 'Response shape', body: '<pre>{\n  "updated": "2026-12-06T12:00:00Z",\n  "rows": [\n    { "symbol": "BTCUSDT", "venue": "binance", "oi_usd": 1234567890 }\n  ]\n}</pre>' },
      { h: 'Why venue labels matter', body: '<p>A single total hides rotation. If Binance OI falls while Hyperliquid OI rises, risk may be moving rather than leaving. Keep the venue field.</p>' },
    ],
    faqs: [
      { q: 'Is OI in USD or contracts?', a: 'The leaderboard uses USD notional. Contract fields depend on the venue.' },
      { q: 'How often is OI updated?', a: 'Venue endpoints update on their own cadence. Use the response timestamp.' },
      { q: 'Can I compare OI across venues?', a: 'Yes, but note the contract specifications and collateral differences.' },
    ],
    related: [{ href: '/api', label: 'API overview' }, { href: '/features/open-interest', label: 'Open interest feature' }, { href: '/developers/funding-rates', label: 'Funding API' }],
  },
  {
    slug: 'order-flow',
    title: 'Order flow API: CVD and executed prints | Quant Desk',
    description: 'Quant Desk order flow API documentation: CVD, taker flow, price impact and example requests. Private beta.',
    h1: 'Order flow API',
    lead: 'Executed prints, taker-side classification, CVD and price-impact fields for the major venues.',
    sections: [
      { h: 'Endpoint', body: '<pre>GET /cvd?symbol=BTCUSDT&amp;interval=15m&amp;limit=96</pre><p>Returns the CVD summary, spot and perp series, venue deltas and divergence.</p>' },
      { h: 'Example response', body: '<pre>{\n  "summary": {\n    "cvd_usd": -624665448,\n    "buy_ratio": 0.4915,\n    "divergence": "confirmed",\n    "control": "balanced"\n  },\n  "spot_series": [],\n  "perp_series": []\n}</pre>' },
      { h: 'Field notes', body: '<p><code>buy_ratio</code> is taker buy volume divided by total taker volume. <code>control</code> is a label for the 45/55 band. <code>divergence</code> compares CVD slope with price change.</p>' },
    ],
    faqs: [
      { q: 'Which venues feed order flow?', a: 'Binance, Coinbase and Hyperliquid tape, depending on the symbol and endpoint.' },
      { q: 'Is CVD spot or perp?', a: 'The response includes both when available, plus a combined summary.' },
      { q: 'How much history is available?', a: 'Depends on the retention window. Contact us for historical API access.' },
    ],
    related: [{ href: '/api', label: 'API overview' }, { href: '/features/cvd-chart', label: 'CVD feature' }, { href: '/features/order-flow', label: 'Order flow feature' }],
  },
];

export const trustPages = [
  {
    slug: 'quant-desk',
    sectionLabel: 'Authors',
    sectionPath: '/authors',
    path: '/authors/quant-desk',
    title: 'Quant Desk editorial team | Authors and methodology',
    description: 'Who writes Quant Desk guides, how the data is recorded and reviewed, and how corrections are handled.',
    h1: 'Quant Desk editorial team',
    lead: 'Quant Desk is a small, family-built data project. Guides are written from recorded market data and reviewed against the methodology page.',
    sections: [
      { h: 'Who writes the pages', body: '<p>Pages are written and maintained by the Quant Desk team, led by Tanue Alain Che. The project is built with his son in Norway. The focus is market microstructure, derivatives data and honest data provenance.</p>' },
      { h: 'How content is reviewed', body: '<p>Every data claim should be traceable to a source and timestamp. Definitions are checked against venue documentation. When a feed is missing, the page says so instead of filling the gap.</p>' },
      { h: 'Corrections', body: '<p>If a number, definition or link is wrong, email <a href="mailto:support@quantdeskterminal.com">support@quantdeskterminal.com</a>. Corrections are logged on the <a href="/corrections">corrections page</a>.</p>' },
    ],
    faqs: [
      { q: 'Is Quant Desk a registered investment adviser?', a: 'No. Quant Desk publishes market data and analytics. It does not provide personalised investment advice.' },
      { q: 'Does Quant Desk accept paid guest posts?', a: 'No. Guides are written in-house or reviewed as clearly credited contributions.' },
      { q: 'How do I report an error?', a: 'Email support@quantdeskterminal.com with the URL and the correction.' },
    ],
    related: [{ href: '/methodology', label: 'Methodology' }, { href: '/coverage', label: 'Coverage' }, { href: '/editorial-policy', label: 'Editorial policy' }],
    schema: 'ProfilePage',
    schemaExtra: { '@type': 'Person', name: 'Tanue Alain Che', jobTitle: 'Founder', worksFor: { '@type': 'Organization', name: 'Quant Desk' }, url: 'https://quantdeskterminal.com/authors/quant-desk' },
  },
  {
    slug: 'editorial-policy',
    sectionLabel: 'Trust',
    sectionPath: '/about',
    title: 'Editorial policy | Quant Desk',
    description: 'How Quant Desk writes, reviews and corrects market data content. Sources, timestamps, AI use and advertising rules.',
    h1: 'Editorial policy',
    lead: 'The rules behind every page: record the source, show the timestamp, separate data from opinion and correct mistakes in public.',
    sections: [
      { h: 'Sources and timestamps', body: '<p>Market data comes from public venue endpoints and official macro sources. Each panel and chart should print its source and time. Missing data is reported as missing.</p>' },
      { h: 'AI use', body: '<p>AI is used as an interpretation layer over structured data. It is not used to invent numbers, reviews, local knowledge or compatibility. AI output is labelled and can be wrong.</p>' },
      { h: 'Commercial relationships', body: '<p>Referral links are labelled. Paid plans are clearly priced. No fake reviews or ratings. No paid links or hidden text.</p>' },
      { h: 'Corrections', body: '<p>Factual corrections are made in the page and logged on <a href="/corrections">/corrections</a>. Contact <a href="mailto:support@quantdeskterminal.com">support@quantdeskterminal.com</a>.</p>' },
    ],
    faqs: [
      { q: 'Is the content investment advice?', a: 'No. It is data and analysis for information. It is not personalised advice.' },
      { q: 'Do you use AI to write pages?', a: 'AI may help with drafts and code, but data claims are checked against sources. The site policy is visible.' },
      { q: 'How are referrals disclosed?', a: 'Partner links are marked sponsored or nofollow and explained on the page.' },
    ],
    related: [{ href: '/authors/quant-desk', label: 'Authors' }, { href: '/corrections', label: 'Corrections' }, { href: '/methodology', label: 'Methodology' }],
  },
  {
    slug: 'corrections',
    sectionLabel: 'Trust',
    sectionPath: '/about',
    title: 'Corrections log | Quant Desk',
    description: 'A public log of factual corrections to Quant Desk pages, with the date and what changed.',
    h1: 'Corrections log',
    lead: 'When a factual claim changes, it is logged here. No silent edits.',
    sections: [
      { h: '2026-12-06', body: '<p>Published the public feature, glossary, comparison, tool and developer documentation clusters. Added the first data snapshot report. No prior claims were changed.</p>' },
      { h: 'How to report a correction', body: '<p>Email <a href="mailto:support@quantdeskterminal.com">support@quantdeskterminal.com</a> with the page URL, the claim and the source. We will reply and update the page if needed.</p>' },
    ],
    faqs: [
      { q: 'Do you log every edit?', a: 'Every factual correction is logged. Small style edits are not.' },
      { q: 'Can I request a source?', a: 'Yes. Ask for the source and timestamp for any data claim.' },
    ],
    related: [{ href: '/editorial-policy', label: 'Editorial policy' }, { href: '/methodology', label: 'Methodology' }, { href: '/coverage', label: 'Coverage' }],
  },
];
