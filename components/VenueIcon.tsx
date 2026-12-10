import React from 'react';

/**
 * Public venue/exchange marks (Binance, Coinbase, Bybit, OKX, Kraken...).
 * Unknown venues fall back to a deterministic letter badge.
 */
const modules = (import.meta as any).glob('../assets/venues/*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

const ICONS: Record<string, string> = {};
for (const [path, url] of Object.entries(modules)) {
  ICONS[path.split('/').pop()!.replace('.svg', '').toLowerCase()] = url;
}

// API venue keys -> icon file names.
const ALIASES: Record<string, string> = {
  binance: 'binance',
  binance_spot: 'binance',
  binance_perp: 'binance',
  binance_us: 'binance',
  coinbase: 'coinbase',
  coinbase_spot: 'coinbase',
  bybit: 'bybit',
  bybit_linear: 'bybit',
  okx: 'okx',
  okx_swap: 'okx',
  kraken: 'kraken',
  gemini: 'gemini',
  bitstamp: 'bitstamp',
  kucoin: 'kucoin',
  gate: 'gate-io',
  gateio: 'gate-io',
  bitget: 'bitget',
  upbit: 'upbit',
  bithumb: 'bithumb',
  'crypto-com': 'crypto-com',
  cryptocom: 'crypto-com',
  hyperliquid: 'hyperliquid',
};

const HUES = ['#10b981', '#f59e0b', '#3b82f6', '#a855f7', '#ef4444', '#06b6d4', '#eab308', '#ec4899'];

const hue = (text: string): string => {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) % 9973;
  return HUES[h % HUES.length];
};

interface Props {
  venue: string;
  size?: number;
  className?: string;
}

const VenueIcon: React.FC<Props> = ({ venue, size = 14, className = '' }) => {
  const key = (venue || '').toLowerCase();
  const url = ICONS[ALIASES[key] || key];
  const label = key.replace(/[^a-z0-9]/g, '').slice(0, 2).toUpperCase() || '?';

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
      style={{ width: size, height: size, fontSize: Math.max(4, size * 0.34), background: hue(key) }}
    >
      {label}
    </span>
  );
};

export default VenueIcon;
