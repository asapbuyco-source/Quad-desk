import fs from 'node:fs';
import path from 'node:path';
import { glossaryPages, comparePages } from './seo-content-glossary.mjs';
import { toolsPages, developerPages, trustPages } from './seo-content-rest.mjs';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'public');
const TODAY = '2026-12-06';
const SITE = 'https://quantdeskterminal.com';

const CSS = `
:root{color-scheme:dark}
*{box-sizing:border-box}
body{margin:0;background:#09090b;color:#e4e4e7;font:16px/1.7 Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
.wrap{max-width:900px;margin:0 auto;padding:42px 20px 80px}
a{color:#60a5fa;text-decoration:none}a:hover{text-decoration:underline}
.brand{display:flex;align-items:center;gap:10px;margin-bottom:22px;font-weight:800;letter-spacing:.16em;font-size:11px;color:#fff}
h1{font-size:36px;line-height:1.12;margin:0 0 10px;color:#fff;letter-spacing:-.02em}
h2{font-size:22px;line-height:1.25;margin:36px 0 10px;color:#fff}
h3{font-size:16px;margin:0 0 5px;color:#fff}
p,li{color:#a1a1aa}
.lead{font-size:17px;line-height:1.65;color:#d4d4d8;max-width:780px}
.crumb{font:10px ui-monospace,monospace;letter-spacing:.08em;text-transform:uppercase;color:#52525b;margin-bottom:22px}
.crumb a{color:#71717a}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;margin:18px 0}
.card{background:linear-gradient(180deg,rgba(24,24,27,.9),rgba(10,10,12,.85));border:1px solid rgba(255,255,255,.08);border-radius:14px;padding:16px 18px}
.card h3{font-size:15px}
.card p{margin:0;font-size:13px}
.card a{display:inline-block;margin-top:8px;font-size:12px;font-weight:700}
.note{background:rgba(59,130,246,.07);border-left:2px solid #3b82f6;padding:10px 14px;color:#c7d2fe;font-size:14px;margin:18px 0}
.warn{background:rgba(245,158,11,.07);border-left:2px solid #f59e0b;padding:10px 14px;color:#fde68a;font-size:13px;margin:18px 0}
.cta{display:inline-block;background:#3b82f6;color:#fff;border-radius:9px;padding:11px 16px;font-weight:700;font-size:13px;margin:8px 8px 0 0}
.cta.alt{background:#18181b;border:1px solid rgba(255,255,255,.15)}
table{width:100%;border-collapse:collapse;margin:16px 0;font-size:13px}
th,td{text-align:left;padding:9px 8px;border-bottom:1px solid rgba(255,255,255,.07);vertical-align:top}
th{color:#fff;font-size:10px;text-transform:uppercase;letter-spacing:.07em}
td:first-child{color:#e4e4e7}
code,pre{font-family:ui-monospace,SFMono-Regular,Menlo,monospace}
code{background:rgba(255,255,255,.06);padding:1px 5px;border-radius:4px;font-size:12px;color:#e4e4e7}
pre{background:#0b0b0e;border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:14px;overflow:auto;font-size:12px;color:#d4d4d8}
.formula{background:rgba(59,130,246,.06);border:1px solid rgba(59,130,246,.2);border-radius:10px;padding:12px 14px;font-family:ui-monospace,monospace;color:#dbeafe;font-size:13px}
.faq{border-top:1px solid rgba(255,255,255,.08);margin-top:36px;padding-top:10px}
.faq h2{font-size:18px}
.faq h3{margin:20px 0 4px}
.faq p{margin:0;font-size:14px}
.related{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0}
.related a{border:1px solid rgba(255,255,255,.1);border-radius:8px;padding:7px 10px;font-size:12px;color:#c7d2fe}
.related a:hover{background:rgba(59,130,246,.1);text-decoration:none}
.tool{display:grid;grid-template-columns:1fr 1fr;gap:14px;background:linear-gradient(180deg,rgba(24,24,27,.9),rgba(10,10,12,.85));border:1px solid rgba(255,255,255,.08);border-radius:14px;padding:18px;margin:18px 0}
.tool label{display:block;font-size:10px;text-transform:uppercase;letter-spacing:.08em;color:#a1a1aa;margin-bottom:5px}
.tool input,.tool select{width:100%;background:#0b0b0e;border:1px solid rgba(255,255,255,.12);border-radius:9px;padding:10px 11px;color:#fff;font:13px ui-monospace,monospace;outline:none}
.tool input:focus{border-color:#3b82f6}
.tool .full{grid-column:1/-1}
.out{grid-column:1/-1;display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:4px}
.cell{background:rgba(59,130,246,.08);border:1px solid rgba(59,130,246,.22);border-radius:10px;padding:10px 12px}
.cell .k{font-size:9px;text-transform:uppercase;letter-spacing:.08em;color:#93c5fd}
.cell .v{font:700 18px ui-monospace,monospace;color:#fff;margin-top:2px}
nav.foot{margin-top:44px;padding-top:20px;border-top:1px solid rgba(255,255,255,.07);display:flex;gap:16px;flex-wrap:wrap;font-size:12px}
.meta{font:10px ui-monospace,monospace;color:#52525b;margin-top:26px}
@media(max-width:620px){h1{font-size:28px}.wrap{padding-top:28px}.tool{grid-template-columns:1fr}.out{grid-template-columns:1fr}h2{font-size:20px}}
`;

function esc(value = '') {
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function json(obj) {
  return JSON.stringify(obj).replace(/</g, '\\u003c');
}

function schemaFor(page) {
  const graph = [
    {
      '@type': page.schema || 'WebPage',
      '@id': `${SITE}${page.path}#page`,
      url: `${SITE}${page.path}`,
      name: page.title,
      description: page.description,
      isPartOf: { '@type': 'WebSite', name: 'Quant Desk', url: SITE },
      dateModified: TODAY,
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}/` },
        { '@type': 'ListItem', position: 2, name: page.sectionLabel || 'Guides', item: `${SITE}${page.sectionPath || '/features'}` },
        { '@type': 'ListItem', position: 3, name: page.h1, item: `${SITE}${page.path}` },
      ],
    },
  ];
  if (page.faqs?.length) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: page.faqs.map(item => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: { '@type': 'Answer', text: item.a },
      })),
    });
  }
  if (page.schemaExtra) graph.push(page.schemaExtra);
  return { '@context': 'https://schema.org', '@graph': graph };
}

function relatedBlock(links = []) {
  if (!links.length) return '';
  return `<div class="related">${links.map(link => `<a href="${link.href}">${esc(link.label)}</a>`).join('')}</div>`;
}

function faqBlock(faqs = []) {
  if (!faqs.length) return '';
  return `<section class="faq"><h2>Frequently asked questions</h2>${faqs.map(item => `<h3>${esc(item.q)}</h3><p>${esc(item.a)}</p>`).join('')}</section>`;
}

function pageHtml(page) {
  const breadcrumb = `<div class="crumb"><a href="/">Home</a> / <a href="${page.sectionPath || '/features'}">${esc(page.sectionLabel || 'Guides')}</a> / ${esc(page.h1)}</div>`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<title>${esc(page.title)}</title>
<meta name="description" content="${esc(page.description)}" />
<link rel="canonical" href="${SITE}${page.path}" />
<link rel="icon" type="image/svg+xml" href="/favicon.svg" />
<meta property="og:type" content="article" />
<meta property="og:title" content="${esc(page.title)}" />
<meta property="og:description" content="${esc(page.description)}" />
<meta property="og:url" content="${SITE}${page.path}" />
<meta property="og:image" content="${SITE}/img/city-nyc.jpg" />
<meta property="og:image:width" content="1600" />
<meta property="og:image:height" content="900" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="robots" content="index, follow, max-image-preview:large" />
<script type="application/ld+json">${json(schemaFor(page))}</script>
<style>${CSS}</style>
</head>
<body>
<div class="wrap">
  <div class="brand">◈ QUANT DESK</div>
  ${breadcrumb}
  <h1>${esc(page.h1)}</h1>
  <p class="lead">${page.lead}</p>
  ${page.rawIntro || ''}
  ${page.sections.map(section => `<section><h2>${esc(section.h)}</h2>${section.body}</section>`).join('')}
  ${page.calculator || ''}
  <div class="note">Every number on Quant Desk is recorded with a source and timestamp. Missing data is shown as missing, not filled in.</div>
  <a class="cta" href="/">Open the terminal</a>
  ${page.ctaHref ? `<a class="cta alt" href="${page.ctaHref}">${esc(page.ctaLabel || 'Learn more')}</a>` : ''}
  ${relatedBlock(page.related)}
  ${faqBlock(page.faqs)}
  <nav class="foot">
    <a href="/features">Features</a>
    <a href="/learn">Glossary</a>
    <a href="/tools">Tools</a>
    <a href="/developers">Developers</a>
    <a href="/compare">Compare</a>
    <a href="/platform">Platform</a>
    <a href="/methodology">Methodology</a>
    <a href="/">Terminal</a>
  </nav>
  <div class="meta">Last reviewed ${TODAY} · Data and analytics only, not investment advice.</div>
</div>
<script src="/site-nav.js" defer></script>
${page.script || ''}
</body>
</html>`;
}

function writePage(page) {
  const file = path.join(OUT, page.file);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, pageHtml(page));
  console.log('wrote', page.file);
}

const featurePages = [
  {
    slug: 'crypto-liquidation-heatmap',
    title: 'Crypto liquidation heatmap: how to read forced-order clusters | Quant Desk',
    description: 'A practical guide to crypto liquidation heatmaps: what the clusters mean, how they are built, and how to use Binance, Bybit and OKX forced-order data without overreacting.',
    h1: 'Crypto liquidation heatmap, explained',
    lead: 'A liquidation heatmap shows where leveraged positions are likely to be forced out. It is a map of pressure, not a promise that price will go there.',
    sections: [
      { h: 'What the heatmap is built from', body: '<p>Liquidation data starts with public forced-order prints from Binance, Bybit, OKX and other venues. Quant Desk groups those prints by price and time, then keeps a rolling history so the clusters are visible as they form. The heatmap is a record of actual forced orders plus a model of where remaining leverage sits.</p><p>A bright cluster does not mean “price must go there.” It means that if price reaches that area, the market may meet a concentration of forced closes. The reaction still depends on the rest of the book.</p>' },
      { h: 'Long and short liquidations are different fuel', body: '<p>Long liquidations create market sells. Short liquidations create market buys. A large long cluster below the current price is fuel for a downside flush; a large short cluster above is fuel for a squeeze. The useful question is not “which is bigger?” but “which side is closer to being triggered?”</p><p>Combine the map with open interest and funding. Rising open interest into a cluster means new leverage is still entering. Falling open interest means the positions are already leaving.</p>' },
      { h: 'How to use it without chasing', body: '<ul><li>Mark the two or three nearest clusters, not every level.</li><li>Check whether open interest is rising or falling into the move.</li><li>Use the cluster as a scenario, not an entry signal.</li><li>Put the stop outside the noise, then size from the stop.</li></ul><p>Quant Desk keeps the liquidation board next to funding, positioning and CVD so the cluster has context.</p>' },
    ],
    faqs: [
      { q: 'Are liquidation heatmaps accurate?', a: 'They are estimates. Actual forced orders are recorded, but the remaining leverage is modelled because exchanges do not publish every liquidation price. Treat the map as a probability surface.' },
      { q: 'Which exchange has the best liquidation data?', a: 'Binance usually has the deepest perpetual volume, but OKX, Bybit and Hyperliquid add useful context. Cross-venue data is better than a single venue.' },
      { q: 'Does a liquidation cluster mean price will reverse?', a: 'No. Forced orders can accelerate a move or mark its end. The order book, CVD and positioning decide the reaction.' },
    ],
    related: [
      { href: '/features/long-short-ratio', label: 'Long/short ratio' },
      { href: '/features/cross-exchange-funding', label: 'Cross-exchange funding' },
      { href: '/tools/liq-calc', label: 'Liquidation calculator' },
      { href: '/learn/liquidation-cascade', label: 'What is a liquidation cascade?' },
    ],
  },
  {
    slug: 'cvd-chart',
    title: 'CVD chart for crypto: cumulative volume delta across venues | Quant Desk',
    description: 'Learn how a CVD chart works, how to read divergence and absorption, and why cross-venue cumulative volume delta is more useful than a single exchange.',
    h1: 'CVD chart: who is actually crossing the spread',
    lead: 'Cumulative volume delta tracks the difference between aggressive buying and aggressive selling. It answers a simple question: who is taking liquidity, and is it working?',
    sections: [
      { h: 'How CVD is calculated', body: '<p>Each executed trade is classified by aggressor side. A market buy that lifts the ask adds volume; a market sell that hits the bid subtracts it. CVD is the running total. The absolute number matters less than the slope and the divergence from price.</p><div class="formula">delta = taker buy volume − taker sell volume<br/>CVD = running sum of delta</div>' },
      { h: 'Divergence is the signal to investigate', body: '<p>Price making a new high while CVD makes a lower high means aggressive buying is fading. Price making a new low while CVD makes a higher low means sellers are losing conviction. Neither is an automatic reversal. They are reasons to look at the book, funding and positioning.</p><p>Cross-venue CVD adds important context. Binance perp flow can be dominated by basis traders or market makers, while Coinbase spot flow may show US buyers. If the two disagree, the reason matters.</p>' },
      { h: 'Absorption: heavy flow, little movement', body: '<p>Large aggressive buying with little price movement means someone is absorbing the orders. That can be a large seller, a market maker or a passive hedge. The same is true in reverse. Quant Desk pairs CVD with price impact so absorption is visible instead of guessed.</p>' },
    ],
    faqs: [
      { q: 'What is CVD in crypto?', a: 'CVD is cumulative volume delta: the running difference between aggressive buy and sell volume. It is a record of taker flow, not total volume.' },
      { q: 'Is CVD bullish or bearish?', a: 'Rising CVD means buyers are more aggressive. Falling CVD means sellers are. The context — price, open interest and the book — decides whether that matters.' },
      { q: 'Why use cross-venue CVD?', a: 'A single venue can be distorted by market makers, basis trades or a local crowd. Multiple tapes show whether the move is broad or venue-specific.' },
    ],
    related: [
      { href: '/features/order-flow', label: 'Order flow' },
      { href: '/learn/what-is-cvd', label: 'What is CVD?' },
      { href: '/features/open-interest', label: 'Open interest' },
      { href: '/platform', label: 'See the platform' },
    ],
  },
  {
    slug: 'cross-exchange-funding',
    title: 'Cross-exchange funding rates: compare Binance, Bybit, OKX and Hyperliquid | Quant Desk',
    description: 'Compare perpetual funding rates across Binance, Bybit, OKX and Hyperliquid. Learn how to read funding spreads, accumulated funding and crowded positioning.',
    h1: 'Cross-exchange funding rates',
    lead: 'Funding is the price of holding a perpetual position. Comparing it across venues shows where leverage is crowded and where the same trade costs less.',
    sections: [
      { h: 'What funding actually pays', body: '<p>A positive funding rate means longs pay shorts. A negative rate means shorts pay longs. The payment is periodic, usually every eight hours, and it is designed to keep the perpetual close to spot. It is a cost, not a forecast.</p><p>The annualised number is useful for comparing venues, but the raw per-interval rate is what you actually pay. Quant Desk shows both.</p>' },
      { h: 'Why the same asset has different funding', body: '<p>Each venue has its own order book, collateral rules and crowd. Binance may carry a large basis-trade short book while Hyperliquid carries directional longs. The funding spread is the market pricing that difference.</p><p>A persistent spread can be a carry opportunity, but it is not free. You need both legs to fill, margin on both venues, and a plan for fees, slippage and liquidation risk.</p>' },
      { h: 'Funding extremes are context, not entries', body: '<p>Very high funding means longs are paying heavily to stay long. That can persist in a strong trend. Very negative funding can persist in a downtrend. The useful read is whether funding is changing while price and open interest are also changing.</p><p>Combine funding with open interest: rising OI and rising funding means new leveraged longs. Rising OI and falling funding means new shorts.</p>' },
    ],
    faqs: [
      { q: 'What is a good funding rate?', a: 'There is no universal good rate. A positive rate is a cost to longs and income to shorts. Compare it with the expected move and the fees on both legs.' },
      { q: 'How often does funding reset?', a: 'Most major perpetual venues settle every eight hours, but intervals vary by venue and product. Always check the contract specification.' },
      { q: 'Can I arbitrage funding across exchanges?', a: 'Yes, in theory: long the low-funding venue and short the high-funding venue. Execution, margin, fees and liquidation risk decide whether it is profitable.' },
    ],
    related: [
      { href: '/tools/funding-arb', label: 'Funding arbitrage calculator' },
      { href: '/learn/funding-rate-explained', label: 'Funding rate explained' },
      { href: '/features/open-interest', label: 'Open interest' },
      { href: '/features/long-short-ratio', label: 'Long/short ratio' },
    ],
  },
  {
    slug: 'open-interest',
    title: 'Crypto open interest: what OI tells you about leverage | Quant Desk',
    description: 'Crypto open interest explained: how OI differs from volume, what rising and falling OI mean, and how to read OI across Binance, Bybit, OKX and Hyperliquid.',
    h1: 'Crypto open interest, without the noise',
    lead: 'Open interest is the amount of risk still open in the market. Volume tells you how much traded; OI tells you whether positions are being created or closed.',
    sections: [
      { h: 'OI and volume are not the same thing', body: '<p>Every trade has a buyer and a seller. If both are opening new positions, open interest rises. If both are closing, it falls. If one opens and one closes, OI stays flat. Volume can be enormous while OI does not move at all.</p><p>That is why a high-volume breakout with flat OI is different from the same move with rising OI. The first is often churn; the second is new risk entering.</p>' },
      { h: 'The four basic combinations', body: '<table><tr><th>Price</th><th>Open interest</th><th>Common read</th></tr><tr><td>Up</td><td>Up</td><td>New longs entering; trend has fuel but also crowding risk.</td></tr><tr><td>Up</td><td>Down</td><td>Short covering or longs taking profit; move may be less durable.</td></tr><tr><td>Down</td><td>Up</td><td>New shorts entering; downside pressure is building.</td></tr><tr><td>Down</td><td>Down</td><td>Long liquidation or profit-taking; leverage is leaving.</td></tr></table>' },
      { h: 'Cross-venue OI changes the read', body: '<p>If Binance OI is falling while Hyperliquid OI is rising, risk may be rotating rather than leaving. Cross-venue OI and funding together show where the leverage is moving. Quant Desk records the venue, the contract and the timestamp so the comparison is honest.</p>' },
    ],
    faqs: [
      { q: 'What does rising open interest mean?', a: 'New positions are being opened. Whether that is bullish or bearish depends on price direction, funding and who is adding the risk.' },
      { q: 'Is open interest bullish?', a: 'Not by itself. Rising OI in an uptrend suggests new longs; rising OI in a downtrend suggests new shorts. Context decides.' },
      { q: 'Why does OI differ by exchange?', a: 'Each venue has different products, collateral rules and traders. Cross-venue OI is more informative than one venue alone.' },
    ],
    related: [
      { href: '/learn/what-is-open-interest', label: 'What is open interest?' },
      { href: '/features/cross-exchange-funding', label: 'Cross-exchange funding' },
      { href: '/features/long-short-ratio', label: 'Long/short ratio' },
      { href: '/learn/what-is-basis', label: 'What is basis?' },
    ],
  },
  {
    slug: 'order-flow',
    title: 'Crypto order flow: executed prints, aggressor side and absorption | Quant Desk',
    description: 'Crypto order flow explained: aggressor side, executed prints, price impact, absorption and how to read the tape without confusing it with the order book.',
    h1: 'Crypto order flow, read properly',
    lead: 'Order flow is the record of what actually traded, who crossed the spread, and how far price moved in response. It is not the same as the resting order book.',
    sections: [
      { h: 'Aggressor side is the first filter', body: '<p>A print marked “buy” means the buyer crossed the spread and lifted the ask. A “sell” means the seller hit the bid. This is not the same as the price ticking up or down. A buy print can occur while price falls if a large passive seller is absorbing it.</p>' },
      { h: 'Price impact tells you whether flow is working', body: '<p>If $10 million of aggressive buying moves price by 0.1%, sellers are absorbing. If $2 million moves it by 0.8%, the book is thin. Quant Desk records both the flow and the price response, so the same print can be judged in context.</p><p>Absorption plus rising open interest is different from absorption plus falling open interest. One is a new position being built; the other is an exit.</p>' },
      { h: 'Tape reading needs a reference', body: '<p>Order flow without price structure is noise. Mark the session high, low, VWAP and the nearest liquidation cluster. Then ask whether aggressive flow is making progress through those levels or failing at them.</p><p>This is why the order-flow board sits next to CVD, positioning, funding and the book rather than in isolation.</p>' },
    ],
    faqs: [
      { q: 'What is order flow in crypto?', a: 'It is the record of executed trades and changes to resting liquidity. It shows who was aggressive and how the market absorbed that aggression.' },
      { q: 'Is order flow the same as the order book?', a: 'No. The order book shows resting intent. Order flow shows what actually executed. Both matter.' },
      { q: 'What is absorption?', a: 'Heavy aggressive flow with little price movement. A passive participant is taking the other side.' },
    ],
    related: [
      { href: '/learn/what-is-order-flow', label: 'What is order flow?' },
      { href: '/features/cvd-chart', label: 'CVD chart' },
      { href: '/features/open-interest', label: 'Open interest' },
      { href: '/platform', label: 'See the platform' },
    ],
  },
  {
    slug: 'hyperliquid-whales',
    title: 'Hyperliquid whale tracker: largest accounts and open positions | Quant Desk',
    description: 'Track the largest Hyperliquid accounts, their open perpetual positions, leverage and unrealised PnL. Learn what whale data can and cannot tell you.',
    h1: 'Hyperliquid whale positions',
    lead: 'Hyperliquid publishes account-level position data. That makes it possible to see what the largest accounts actually hold, not just guess from aggregate open interest.',
    sections: [
      { h: 'What the whale board shows', body: '<p>Quant Desk reads public Hyperliquid account state and lists the largest accounts, their open positions, leverage, entry price and unrealised PnL. It is a snapshot of disclosed on-chain positions, not a copy-trading signal.</p><p>A large position can be a directional bet, a hedge, a market-making inventory or part of a basis trade. The label “whale” does not tell you which.</p>' },
      { h: 'How to use whale data', body: '<ul><li>Look for concentration: one account holding a large share of open interest.</li><li>Check whether the position is adding or reducing.</li><li>Compare the whale book with aggregate OI and funding.</li><li>Treat a single account as one data point, not a consensus.</li></ul>' },
      { h: 'The limits are part of the data', body: '<p>Hyperliquid is one venue. Its whale book does not represent Binance, Bybit or OKX. Some accounts are market makers or vaults. Some positions are hedged elsewhere. Quant Desk labels the venue and the timestamp so the scope is clear.</p>' },
    ],
    faqs: [
      { q: 'Can I copy Hyperliquid whales?', a: 'You can observe them, but copying is risky. You do not know their hedge, time horizon, collateral or exit plan.' },
      { q: 'Are Hyperliquid whale positions real?', a: 'They are public account positions on Hyperliquid. They are real for that venue, but they may be hedged on another venue.' },
      { q: 'What does whale concentration mean?', a: 'A few accounts hold a large share of open interest. That can increase fragility if they exit, but it is not a direction signal.' },
    ],
    related: [
      { href: '/features/open-interest', label: 'Open interest' },
      { href: '/features/long-short-ratio', label: 'Long/short ratio' },
      { href: '/platform', label: 'Whale board' },
      { href: '/coverage', label: 'Data coverage' },
    ],
  },
  {
    slug: 'long-short-ratio',
    title: 'Crypto long/short ratio: retail vs top traders | Quant Desk',
    description: 'Read crypto long/short ratios properly: account ratio vs position ratio, retail vs top traders, and why a crowded side is context rather than a contrarian signal.',
    h1: 'Crypto long/short ratio',
    lead: 'A long/short ratio tells you how many accounts or how much notional sits on each side. It does not tell you when the crowd will be wrong.',
    sections: [
      { h: 'Accounts versus positions', body: '<p>An account ratio counts accounts. A position ratio weights by size. A market can have 70% of accounts long but 60% of notional short. Those are completely different pictures.</p><p>Binance publishes both retail and top-trader ratios. Quant Desk labels which one is shown instead of blending them into a fake “sentiment score.”</p>' },
      { h: 'Crowding is a condition, not a timing tool', body: '<p>A crowded long book can stay crowded through a strong trend. The useful questions are whether funding is paying for that crowding, whether open interest is still rising, and whether price is making progress. Crowding plus failing price is more interesting than crowding alone.</p>' },
      { h: 'Cross-check with liquidation clusters', body: '<p>If retail is heavily long and the nearest large liquidation cluster is below price, a flush has fuel. If top traders are also long, the picture is different. Quant Desk puts the ratio next to liquidations, funding and OI so the labels stay honest.</p>' },
    ],
    faqs: [
      { q: 'Is a high long/short ratio bullish?', a: 'Not necessarily. It means more accounts or notional are long. If everyone is already long, the marginal buyer may be scarce.' },
      { q: 'What is the difference between retail and top-trader ratio?', a: 'Retail uses smaller accounts; top traders use larger accounts by rank or notional. They often disagree.' },
      { q: 'Which long/short ratio is best?', a: 'There is no best. Use the one that matches the question and check whether it is account-weighted or position-weighted.' },
    ],
    related: [
      { href: '/learn/long-short-ratio', label: 'Long/short ratio glossary' },
      { href: '/features/crypto-liquidation-heatmap', label: 'Liquidation heatmap' },
      { href: '/features/open-interest', label: 'Open interest' },
      { href: '/platform', label: 'Positioning board' },
    ],
  },
  {
    slug: 'crypto-options',
    title: 'Crypto options data: DVOL, max pain and strike concentration | Quant Desk',
    description: 'Read crypto options data: Deribit DVOL, implied volatility, max pain, open interest by strike and expiry. Learn how options context changes the perp read.',
    h1: 'Crypto options context',
    lead: 'Options data shows where volatility is priced and where expiries may pin price. It is a different lens from perpetual funding and order flow.',
    sections: [
      { h: 'DVOL is the volatility regime', body: '<p>Deribit DVOL is a forward-looking implied volatility index. Rising DVOL means options are getting more expensive; falling DVOL means the market is pricing calmer conditions. It is not a direction signal, but it changes how much movement is already priced.</p>' },
      { h: 'Max pain is a magnet, not a guarantee', body: '<p>Max pain is the strike where the most option value would expire worthless. Large open interest around a strike can create hedging flows into expiry, but price does not have to pin there. Treat it as a zone of attention.</p>' },
      { h: 'Use options with perp data', body: '<p>If perp funding is crowded long while call skew is falling, the market may be hedging or fading. If spot is flat while DVOL spikes, something is being repriced. Quant Desk shows Deribit options beside funding, OI and liquidations so the comparison is visible.</p>' },
    ],
    faqs: [
      { q: 'What is DVOL?', a: 'Deribit’s implied volatility index for crypto options. It reflects the market’s expectation of future volatility.' },
      { q: 'Does max pain predict price?', a: 'No. It is a strike with high option open interest. Hedging can influence price into expiry, but it is not a forecast.' },
      { q: 'Why do options matter for perps?', a: 'Options hedging can create perp flow. Volatility regimes also change how far a funding or liquidation move can travel.' },
    ],
    related: [
      { href: '/features/open-interest', label: 'Open interest' },
      { href: '/features/cross-exchange-funding', label: 'Funding rates' },
      { href: '/coverage', label: 'Coverage' },
      { href: '/platform', label: 'Options board' },
    ],
  },
  {
    slug: 'rsi-screener',
    title: 'Crypto RSI screener: multi-timeframe heatmap | Quant Desk',
    description: 'A crypto RSI screener for 15m, 1h and 4h across liquid perpetuals. Learn how to use RSI heat without treating oversold as a buy signal.',
    h1: 'Crypto RSI screener',
    lead: 'RSI is a momentum oscillator, not a reversal button. A multi-timeframe screener is useful because it shows where momentum is stretched and where timeframes disagree.',
    sections: [
      { h: 'What the heat table shows', body: '<p>Quant Desk calculates RSI(14) on 15m, 1h and 4h for the most liquid perpetuals. The heat table makes it easy to spot assets that are stretched on one timeframe while the others are neutral.</p><p>Oversold in an uptrend is different from oversold in a downtrend. The screener is a filter for attention, not a trade list.</p>' },
      { h: 'Timeframe conflict is the useful part', body: '<p>If 15m is oversold but 4h is still overbought, the short-term pullback may be noise inside a larger move. If all three align at an extreme, the move is more mature. Combine that with funding and OI to see whether the extreme is crowded.</p>' },
      { h: 'RSI plus structure', body: '<p>Use RSI at a known level: session high, VWAP, liquidation cluster or range edge. An oversold reading at support is different from an oversold reading in free fall. The screener narrows the list; the chart and order flow decide.</p>' },
    ],
    faqs: [
      { q: 'What RSI period does Quant Desk use?', a: 'RSI(14) on 15m, 1h and 4h across the liquid perpetual universe.' },
      { q: 'Is RSI oversold a buy signal?', a: 'No. Oversold can persist in a downtrend. Use it with structure, funding and order flow.' },
      { q: 'Why multiple timeframes?', a: 'A single timeframe can hide conflict. The heat table shows alignment and disagreement.' },
    ],
    related: [
      { href: '/features/order-flow', label: 'Order flow' },
      { href: '/features/cvd-chart', label: 'CVD chart' },
      { href: '/platform', label: 'RSI board' },
      { href: '/tools/risk-reward-calculator', label: 'Risk/reward calculator' },
    ],
  },
  {
    slug: 'ai-market-analysis',
    title: 'AI crypto market analysis that reads live data | Quant Desk',
    description: 'How Quant Desk uses live market data with an AI assistant: what it can answer, where it fails, and why a data-first assistant is different from a signal bot.',
    h1: 'AI market analysis, with the data first',
    lead: 'An AI answer is only as good as the context it receives. Quant Desk loads live prices, funding, CVD, liquidations, positioning and macro data before the assistant responds.',
    sections: [
      { h: 'What the assistant does', body: '<p>Ask about the chart, funding, liquidations, positioning or macro. The assistant gets a structured snapshot of the relevant data and is asked to answer from it. It can give a long, short or wait lean with confidence, entry, invalidation and risk context.</p><p>That is not the same as a prediction engine. It is a way to interrogate a large data set in plain language.</p>' },
      { h: 'What it cannot do', body: '<p>It cannot see the future, guarantee a fill or replace risk management. It can be wrong. It can miss context. It should not be used as personalised investment advice. Missing data is reported as missing rather than invented.</p>' },
      { h: 'How to ask better questions', body: '<ul><li>Name the asset and timeframe.</li><li>Ask what changed across venues.</li><li>Ask for invalidation, not just direction.</li><li>Ask what data is missing.</li></ul>' },
    ],
    faqs: [
      { q: 'Does Quant Desk AI give trading signals?', a: 'It gives data-based leans with context and risk. It is not a guaranteed signal service or personalised advice.' },
      { q: 'What data does the assistant read?', a: 'Live prices, funding, open interest, CVD, liquidations, positioning, options and macro context, depending on the question.' },
      { q: 'Can the AI be wrong?', a: 'Yes. It is an interpretation layer over data, not a prediction engine. Always verify and manage risk.' },
    ],
    related: [
      { href: '/features/order-flow', label: 'Order flow' },
      { href: '/features/cvd-chart', label: 'CVD' },
      { href: '/platform', label: 'AI workspace' },
      { href: '/methodology', label: 'Methodology' },
    ],
  },
];

for (const page of featurePages) {
  page.file = `features/${page.slug}.html`;
  page.path = `/features/${page.slug}`;
  page.sectionLabel = 'Features';
  page.sectionPath = '/features';
  page.schema = 'WebPage';
  writePage(page);
}
for (const page of glossaryPages) {
  page.file = `learn/${page.slug}.html`;
  page.path = `/learn/${page.slug}`;
  page.sectionLabel = 'Glossary';
  page.sectionPath = '/learn';
  page.schema = 'WebPage';
  writePage(page);
}
for (const page of comparePages) {
  page.file = `compare/${page.slug}.html`;
  page.path = `/compare/${page.slug}`;
  page.sectionLabel = 'Compare';
  page.sectionPath = '/compare';
  page.schema = 'WebPage';
  writePage(page);
}
for (const page of toolsPages) {
  page.file = `tools/${page.slug}.html`;
  page.path = `/tools/${page.slug}`;
  page.schemaExtra = {
    '@type': 'HowTo',
    name: page.h1,
    description: page.description,
    step: page.sections.map((section, index) => ({
      '@type': 'HowToStep',
      position: index + 1,
      name: section.h,
      text: section.body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
    })),
  };
  writePage(page);
}
for (const page of developerPages) {
  page.file = `developers/${page.slug}.html`;
  page.path = `/developers/${page.slug}`;
  page.sectionLabel = 'Developers';
  page.sectionPath = '/developers';
  page.schema = 'TechArticle';
  writePage(page);
}
for (const page of trustPages) {
  page.file = page.slug === 'quant-desk' ? 'authors/quant-desk.html' : `${page.slug}.html`;
  page.path = page.path || `/${page.slug}`;
  page.schema = page.schema || 'WebPage';
  writePage(page);
}

function hubPage({ title, description, h1, lead, pathName, cards, extra = '' }) {
  return {
    title,
    description,
    h1,
    lead,
    path: pathName,
    file: `${pathName.replace(/^\//, '')}/index.html`,
    sectionLabel: 'Guides',
    sectionPath: pathName,
    schema: 'CollectionPage',
    sections: [{ h: 'Start here', body: `<div class="grid">${cards.map(card => `<div class="card"><h3><a href="${card.href}">${esc(card.title)}</a></h3><p>${esc(card.desc)}</p></div>`).join('')}</div>${extra}` }],
    faqs: [],
    related: [],
  };
}

writePage(hubPage({
  title: 'Crypto derivatives data features | Quant Desk',
  description: 'Explore Quant Desk features: liquidation heatmaps, CVD, cross-exchange funding, open interest, order flow, Hyperliquid whales, options and RSI screening.',
  h1: 'Features and data guides',
  lead: 'Public guides to every major Quant Desk board. Each page explains what the data means, how it is recorded and where it can mislead.',
  pathName: '/features',
  cards: featurePages.map(page => ({ href: page.path, title: page.h1, desc: page.description })),
}));

writePage(hubPage({
  title: 'Crypto calculators and risk tools | Quant Desk',
  description: 'Free crypto calculators for funding rates, basis, position size, liquidation price, risk/reward and DCA.',
  h1: 'Crypto calculators',
  lead: 'Risk-first tools that show the maths. No account required.',
  pathName: '/tools',
  cards: [
    ...toolsPages.map(page => ({ href: page.path, title: page.h1, desc: page.description })),
    { href: '/tools/position-size', title: 'Position size calculator', desc: 'Size a trade from account risk and stop distance.' },
    { href: '/tools/liq-calc', title: 'Liquidation calculator', desc: 'Estimate long and short liquidation prices from leverage and maintenance.' },
    { href: '/tools/funding-arb', title: 'Funding arbitrage calculator', desc: 'Estimate cross-venue carry after fees.' },
    { href: '/tools/dca', title: 'DCA planner', desc: 'Plan a dollar-cost averaging schedule.' },
  ],
}));

writePage(hubPage({
  title: 'Crypto derivatives data API | Quant Desk',
  description: 'Developer documentation for Quant Desk market data: funding, liquidations, open interest, CVD and order flow. Private beta.',
  h1: 'Developer documentation',
  lead: 'The public data endpoints are documented here. Authenticated API keys and higher limits are in private beta.',
  pathName: '/developers',
  cards: developerPages.map(page => ({ href: page.path, title: page.h1, desc: page.description })),
  extra: '<div class="warn">API access is in private beta. Contact support@quantdeskterminal.com with the venues, symbols and cadence you need.</div>',
}));

writePage(hubPage({
  title: 'Quant Desk authors and reviewers | Quant Desk',
  description: 'Who writes and reviews Quant Desk market data guides, and how corrections are handled.',
  h1: 'Authors and reviewers',
  lead: 'The people behind the pages, and the rules they follow.',
  pathName: '/authors',
  cards: [{ href: '/authors/quant-desk', title: 'Quant Desk editorial team', desc: 'Founder-led, family-built, data-first. Read the author page and review policy.' }],
  extra: '<p><a href="/editorial-policy">Editorial policy</a> · <a href="/corrections">Corrections</a> · <a href="/methodology">Methodology</a></p>',
}));

writePage(hubPage({
  title: 'Crypto derivatives data reports | Quant Desk',
  description: 'Recorded crypto derivatives snapshots: liquidations, funding extremes, open interest, CVD and market structure.',
  h1: 'Data reports',
  lead: 'Periodic snapshots built from recorded public market data. Each report states its timestamp and known limits.',
  pathName: '/reports',
  cards: [
    { href: '/reports/2026-12-06-crypto-derivatives-snapshot', title: 'Crypto derivatives snapshot — 6 Dec 2026', desc: 'BTC price, 24h liquidations, CVD, funding extremes and cross-venue premiums.' },
  ],
}));

async function buildSnapshotReport() {
  const get = async (url, fallback) => {
    try {
      const res = await fetch(`https://quantdeskterminal.com/api${url}`, { headers: { Accept: 'application/json' } });
      if (!res.ok) return fallback;
      return await res.json();
    } catch {
      return fallback;
    }
  };
  const [liq, market, funding, cvd] = await Promise.all([
    get('/liquidations?minutes=1440&limit=1', null),
    get('/live-market?symbol=BTCUSDT', null),
    get('/funding-heatmap', null),
    get('/cvd?symbol=BTCUSDT&interval=15m&limit=96', null),
  ]);
  const usd = value => {
    const number = Number(value) || 0;
    return `${number < 0 ? '-' : ''}$${Math.round(Math.abs(number)).toLocaleString('en-US')}`;
  };
  const price = value => {
    const number = Number(value) || 0;
    if (Math.abs(number) > 0 && Math.abs(number) < 1) return `$${number.toFixed(4)}`;
    return `${number < 0 ? '-' : ''}$${Math.abs(number).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
  };
  const pct = value => `${Number(value) >= 0 ? '+' : ''}${Number(value || 0).toFixed(3)}%`;
  const totals = liq?.totals || {};
  const spot = market?.venues?.binance_spot?.price;
  const perp = market?.venues?.binance_perp?.price;
  const rows = [
    ['BTC spot (Binance)', spot ? usd(spot) : 'Unavailable'],
    ['BTC perp (Binance)', perp ? usd(perp) : 'Unavailable'],
    ['Coinbase premium', market?.cross?.coinbase_premium_pct != null ? pct(market.cross.coinbase_premium_pct) : 'Unavailable'],
    ['Hyperliquid premium', market?.cross?.hyperliquid_premium_pct != null ? pct(market.cross.hyperliquid_premium_pct) : 'Unavailable'],
    ['24h long liquidations', totals.long_usd != null ? usd(totals.long_usd) : 'Unavailable'],
    ['24h short liquidations', totals.short_usd != null ? usd(totals.short_usd) : 'Unavailable'],
    ['Forced orders recorded', totals.count != null ? Number(totals.count).toLocaleString('en-US') : 'Unavailable'],
    ['BTC CVD (24h window)', cvd?.summary?.cvd_usd != null ? usd(cvd.summary.cvd_usd) : 'Unavailable'],
    ['BTC CVD buy ratio', cvd?.summary?.buy_ratio != null ? `${(cvd.summary.buy_ratio * 100).toFixed(1)}%` : 'Unavailable'],
    ['BTC CVD divergence', cvd?.summary?.divergence || 'Unavailable'],
  ];
  const table = `<table><tr><th>Metric</th><th>Snapshot</th></tr>${rows.map(([key, value]) => `<tr><td>${esc(key)}</td><td>${esc(value)}</td></tr>`).join('')}</table>`;
  const extreme = (list = []) => list.slice(0, 5).map(row => `<tr><td>${esc(String(row.symbol).replace('USDT', ''))}</td><td>${(Number(row.funding_rate) * 100).toFixed(4)}%</td><td>${price(row.mark_price)}</td></tr>`).join('');
  const fundingTable = funding ? `<h2>Funding extremes</h2><table><tr><th>Symbol</th><th>Funding</th><th>Mark</th></tr>${extreme(funding.highest)}</table><p class="meta">Highest funding in the snapshot. Positive funding means longs pay shorts.</p><table><tr><th>Symbol</th><th>Funding</th><th>Mark</th></tr>${extreme(funding.lowest)}</table><p class="meta">Lowest funding in the snapshot. Negative funding means shorts pay longs.</p>` : '<h2>Funding extremes</h2><p>Funding data was unavailable when this snapshot was generated.</p>';

  writePage({
    slug: '2026-12-06-crypto-derivatives-snapshot',
    title: 'Crypto derivatives snapshot — 6 December 2026 | Quant Desk',
    description: 'A recorded snapshot of BTC price, 24-hour liquidations, CVD, cross-venue premiums and funding extremes from public crypto derivatives venues.',
    h1: 'Crypto derivatives snapshot — 6 December 2026',
    lead: 'A point-in-time snapshot from public venue data. Figures are recorded exactly as returned at generation and are not a live quote.',
    path: '/reports/2026-12-06-crypto-derivatives-snapshot',
    file: 'reports/2026-12-06-crypto-derivatives-snapshot.html',
    sectionLabel: 'Reports',
    sectionPath: '/reports',
    schema: 'Article',
    sections: [
      { h: 'Market snapshot', body: table },
      { h: 'Funding extremes', body: fundingTable },
      { h: 'What this snapshot does not say', body: '<p>A snapshot is not a signal. It cannot tell you what happens next. It records the conditions at one moment: where leverage was, which side had been liquidated and whether aggressive flow was buying or selling.</p><p>Use it as a baseline for the next report, not as a trade recommendation.</p>' },
    ],
    faqs: [
      { q: 'When was this snapshot taken?', a: '6 December 2026, using the public Quant Desk endpoints at generation time.' },
      { q: 'Is this live data?', a: 'No. It is a static snapshot. The terminal shows the current data.' },
      { q: 'Can I reuse this report?', a: 'Yes, with a link to the page and the date. Do not present it as current data.' },
    ],
    related: [{ href: '/reports', label: 'All reports' }, { href: '/features/crypto-liquidation-heatmap', label: 'Liquidation heatmap' }, { href: '/features/cvd-chart', label: 'CVD chart' }],
    schemaExtra: {
      '@type': 'Dataset',
      name: 'Quant Desk crypto derivatives snapshot 2026-12-06',
      description: 'BTC price, 24h liquidation totals, CVD summary and funding extremes from public venues.',
      temporalCoverage: '2026-12-06',
      creator: { '@type': 'Organization', name: 'Quant Desk' },
    },
  });
}
await buildSnapshotReport();

function addSitemap() {
  const file = path.join(OUT, 'sitemap.xml');
  let xml = fs.readFileSync(file, 'utf8');
  const existing = new Set([...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]));
  const urls = [
    '/features',
    ...featurePages.map(p => p.path),
    ...glossaryPages.map(p => p.path),
    '/tools',
    ...toolsPages.map(p => p.path),
    ...comparePages.map(p => p.path),
    '/developers',
    ...developerPages.map(p => p.path),
    '/reports',
    '/reports/2026-12-06-crypto-derivatives-snapshot',
    '/authors',
    '/authors/quant-desk',
    '/editorial-policy',
    '/corrections',
  ];
  const additions = urls.filter(url => !existing.has(`${SITE}${url}`)).map(url => `  <url>\n    <loc>${SITE}${url}</loc>\n    <lastmod>${TODAY}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.7</priority>\n  </url>`).join('\n');
  if (additions) {
    xml = xml.replace('</urlset>', `${additions}\n</urlset>`);
    fs.writeFileSync(file, xml);
    console.log('updated sitemap with', urls.length, 'candidate URLs');
  }
}
addSitemap();

function updateLlms() {
  const file = path.join(OUT, 'llms.txt');
  let text = fs.readFileSync(file, 'utf8');
  if (text.includes('## Features')) return;
  text += `\n## Features\n- [Features hub](https://quantdeskterminal.com/features): guides to liquidation heatmaps, CVD, funding, open interest, order flow, whales, options and RSI.\n- [Liquidation heatmap](https://quantdeskterminal.com/features/crypto-liquidation-heatmap)\n- [CVD chart](https://quantdeskterminal.com/features/cvd-chart)\n- [Cross-exchange funding](https://quantdeskterminal.com/features/cross-exchange-funding)\n- [Open interest](https://quantdeskterminal.com/features/open-interest)\n- [Order flow](https://quantdeskterminal.com/features/order-flow)\n- [Hyperliquid whales](https://quantdeskterminal.com/features/hyperliquid-whales)\n- [Crypto options](https://quantdeskterminal.com/features/crypto-options)\n- [AI market analysis](https://quantdeskterminal.com/features/ai-market-analysis)\n\n## Tools\n- [Tools hub](https://quantdeskterminal.com/tools): funding, basis, risk/reward, position size, liquidation and DCA calculators.\n\n## Developers\n- [Developer documentation](https://quantdeskterminal.com/developers): funding, liquidations, open interest and CVD endpoints.\n\n## Reports\n- [Data reports](https://quantdeskterminal.com/reports): recorded crypto derivatives snapshots.\n\n## Trust\n- [Authors](https://quantdeskterminal.com/authors/quant-desk)\n- [Editorial policy](https://quantdeskterminal.com/editorial-policy)\n- [Corrections](https://quantdeskterminal.com/corrections)\n`;
  fs.writeFileSync(file, text);
}
updateLlms();
