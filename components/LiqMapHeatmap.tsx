import React, { useEffect, useRef } from 'react';

export interface LiqMapPrint {
  t: number;
  p: number;
  n: number;
  side: 'long' | 'short';
  venue?: string;
}

export interface LiqMapHover {
  price: number;
  t: number;
  long: number;
  short: number;
}

interface Props {
  rows: number[];
  cols: number[];
  long: number[][];
  short: number[][];
  price: number;
  side: 'both' | 'long' | 'short';
  prints?: LiqMapPrint[];
  height?: number;
  markerPrice?: number | null;
  className?: string;
  onHover?: (cell: LiqMapHover | null) => void;
}

const px = (v: number) => {
  const abs = Math.abs(v);
  const digits = abs >= 1000 ? 0 : abs >= 10 ? 1 : abs >= 1 ? 2 : abs >= 0.01 ? 4 : 6;
  return v.toLocaleString(undefined, { maximumFractionDigits: digits });
};

const when = (t: number, span: number) => {
  const d = new Date(t);
  if (span <= 48 * 3600_000) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  }
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
};

const LiqMapHeatmap: React.FC<Props> = ({
  rows, cols, long, short, price, side, prints = [], height = 360, markerPrice, className = '', onHover,
}) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const layoutRef = useRef<{
    left: number; top: number; plotW: number; plotH: number; cellW: number; cellH: number;
  } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let frame = 0;
    const draw = () => {
      const width = Math.max(240, wrap.clientWidth);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = '100%';
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const left = 58;
      const top = 10;
      const bottom = 24;
      const plotW = Math.max(20, width - left - 10);
      const plotH = Math.max(20, height - top - bottom);
      layoutRef.current = { left, top, plotW, plotH, cellW: plotW / Math.max(1, cols.length), cellH: plotH / Math.max(1, rows.length) };

      ctx.fillStyle = '#08080b';
      ctx.fillRect(0, 0, width, height);

      if (!rows.length || !cols.length) {
        ctx.fillStyle = '#64748b';
        ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'center';
        ctx.fillText('No LiqMap data for this symbol yet', width / 2, height / 2);
        return;
      }

      let maxV = 1;
      for (let r = 0; r < rows.length; r++) {
        const lr = long[r] || [];
        const sr = short[r] || [];
        for (let c = 0; c < cols.length; c++) {
          const v = (lr[c] || 0) + (sr[c] || 0);
          if (v > maxV) maxV = v;
        }
      }

      const cellW = plotW / cols.length;
      const cellH = plotH / rows.length;

      for (let r = 0; r < rows.length; r++) {
        const lr = long[r] || [];
        const sr = short[r] || [];
        const y = top + plotH - (r + 1) * cellH;
        for (let c = 0; c < cols.length; c++) {
          const lv = lr[c] || 0;
          const sv = sr[c] || 0;
          const v = side === 'long' ? lv : side === 'short' ? sv : lv + sv;
          if (v <= 0) continue;
          const alpha = Math.min(0.95, Math.pow(v / maxV, 0.55) * 1.05);
          const isLong = side === 'long' || (side === 'both' && lv >= sv);
          ctx.fillStyle = isLong ? `rgba(244,63,94,${alpha})` : `rgba(45,212,191,${alpha})`;
          ctx.fillRect(left + c * cellW, y, cellW + 1, cellH + 1);
        }
      }

      // Price grid and labels.
      ctx.font = '9px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (let i = 0; i <= 4; i++) {
        const frac = i / 4;
        const y = top + plotH - frac * plotH;
        const p = rows[0] + (rows[rows.length - 1] - rows[0]) * frac;
        ctx.strokeStyle = 'rgba(255,255,255,0.055)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(left, y);
        ctx.lineTo(left + plotW, y);
        ctx.stroke();
        ctx.fillStyle = '#64748b';
        ctx.fillText(px(p), left - 7, y);
      }

      // Time labels.
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      const span = cols[cols.length - 1] - cols[0];
      [0, Math.floor(cols.length / 2), cols.length - 1].forEach(i => {
        const x = left + (i + 0.5) * cellW;
        ctx.fillStyle = '#64748b';
        ctx.fillText(when(cols[i], span), x, top + plotH + 7);
      });

      // Current price line.
      const priceY = (p: number) => top + plotH - ((p - rows[0]) / (rows[rows.length - 1] - rows[0] || 1)) * plotH;
      if (price >= rows[0] && price <= rows[rows.length - 1]) {
        const y = priceY(price);
        ctx.strokeStyle = 'rgba(255,255,255,0.9)';
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(left, y);
        ctx.lineTo(left + plotW, y);
        ctx.stroke();
        ctx.setLineDash([]);
        const label = px(price);
        ctx.font = 'bold 9px ui-monospace, SFMono-Regular, Menlo, monospace';
        const tw = ctx.measureText(label).width + 10;
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.fillRect(width - tw - 3, y - 7, tw, 14);
        ctx.fillStyle = '#09090b';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, width - tw / 2 - 3, y);
      }

      // Position-check marker.
      if (markerPrice && markerPrice >= rows[0] && markerPrice <= rows[rows.length - 1]) {
        const y = priceY(markerPrice);
        ctx.strokeStyle = 'rgba(250,204,21,0.95)';
        ctx.setLineDash([2, 3]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(left, y);
        ctx.lineTo(left + plotW, y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(250,204,21,0.95)';
        ctx.font = 'bold 9px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'bottom';
        ctx.fillText('your liq', left + 4, y - 2);
      }

      // Real liquidation prints.
      if (prints.length) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(left, top, plotW, plotH);
        ctx.clip();
        for (const p of prints) {
          if (p.p < rows[0] || p.p > rows[rows.length - 1]) continue;
          const x = left + ((p.t - cols[0]) / (span || 1)) * plotW;
          const y = priceY(p.p);
          const r = 1.3 + Math.min(2.4, Math.log10(Math.max(10, p.n)) - 3);
          ctx.beginPath();
          ctx.arc(x, y, Math.max(1.2, r), 0, Math.PI * 2);
          ctx.fillStyle = p.side === 'long' ? 'rgba(251,146,60,0.9)' : 'rgba(253,186,116,0.75)';
          ctx.fill();
        }
        ctx.restore();
      }

      // Border.
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1;
      ctx.strokeRect(left, top, plotW, plotH);
    };

    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    };
    schedule();
    const ro = new ResizeObserver(schedule);
    ro.observe(wrap);
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      window.removeEventListener('resize', schedule);
    };
  }, [rows, cols, long, short, price, side, prints, height, markerPrice]);

  const onMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!onHover) return;
    const canvas = canvasRef.current;
    const L = layoutRef.current;
    if (!canvas || !L) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    if (x < L.left || x > L.left + L.plotW || y < L.top || y > L.top + L.plotH) {
      onHover(null);
      return;
    }
    const c = Math.min(cols.length - 1, Math.max(0, Math.floor((x - L.left) / L.cellW)));
    const rFromTop = Math.min(rows.length - 1, Math.max(0, Math.floor((y - L.top) / L.cellH)));
    const r = rows.length - 1 - rFromTop;
    onHover({
      price: rows[r],
      t: cols[c],
      long: long[r]?.[c] || 0,
      short: short[r]?.[c] || 0,
    });
  };

  return (
    <div ref={wrapRef} className={className}>
      <canvas ref={canvasRef} onMouseMove={onMove} onMouseLeave={() => onHover?.(null)} className="block w-full cursor-crosshair" />
    </div>
  );
};

export default LiqMapHeatmap;
