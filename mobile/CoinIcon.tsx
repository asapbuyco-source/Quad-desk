import React from 'react';

/**
 * Real coin marks for every currency the app mentions.
 * All 483 logos from assets/coins are bundled offline; unknown/newer tickers
 * fall back to a deterministic letter badge so the layout never breaks.
 */
const modules = (import.meta as any).glob('../assets/coins/*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

const ICONS: Record<string, string> = {};
for (const [path, url] of Object.entries(modules)) {
  const name = path.split('/').pop()!.replace('.svg', '').toLowerCase();
  ICONS[name] = url;
}

const ALIASES: Record<string, string> = {
  pol: 'matic', render: 'rndr', xbt: 'btc', bcc: 'bch', miota: 'iota',
};

export const coinBase = (symbol: string): string =>
  (symbol || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .replace(/(USDT|USDC|BUSD|USD)$/, '');

const HUES = ['#f59e0b', '#3b82f6', '#10b981', '#a855f7', '#ef4444', '#06b6d4', '#eab308', '#ec4899'];

const hue = (text: string): string => {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) % 9973;
  return HUES[h % HUES.length];
};

interface Props {
  symbol: string;
  size?: number;
  className?: string;
}

const CoinIcon: React.FC<Props> = ({ symbol, size = 16, className = '' }) => {
  const base = coinBase(symbol);
  const key = ALIASES[base.toLowerCase()] || base.toLowerCase();
  const url = ICONS[key];

  if (url) {
    return (
      <img
        src={url}
        alt=""
        aria-hidden
        width={size}
        height={size}
        className={`inline-block shrink-0 rounded-full object-contain ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }

  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-black text-white ${className}`}
      style={{ width: size, height: size, fontSize: Math.max(4, size * 0.32), background: hue(base) }}
    >
      {base.slice(0, 3)}
    </span>
  );
};

export default CoinIcon;
