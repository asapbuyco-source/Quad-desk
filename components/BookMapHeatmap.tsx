import React, { useEffect, useRef } from 'react';

export interface BookMapFrame {
  t: number;
  mid: number;
  bid: [number, number][];
  ask: [number, number][];
}

export interface BookMapHover {
  t: number;
  bin: number;
  distancePct: number;
  side: 'bid' | 'ask' | null;
  usd: number;
}

interface Props {
  frames: BookMapFrame[];
  bins: number;
  rangePct: number;
  height?: number;
  className?: string;
  onHover?: (cell: BookMapHover | null) => void;
}

const when = (t: number, span: number) => {
  const d = new Date(t);
  if (span <= 12 * 3600_000) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  return d.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
};

const BookMapHeatmap: React.FC<Props> = ({ frames, bins, rangePct, height = 360, className = '', onHover }) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const layoutRef = useRef<{ left: number; top: number; plotW: number; plotH: number; cellW: number; cellH: number } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const draw = () => {
      const width = Math.max(240, wrap.clientWidth);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = '100%';
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const left = 48;
      const top = 8;
      const bottom = 24;
      const plotW = Math.max(20, width - left - 10);
      const plotH = Math.max(20, height - top - bottom);
      const cellW = plotW / Math.max(1, frames.length);
      const cellH = plotH / Math.max(1, bins);
      layoutRef.current = { left, top, plotW, plotH, cellW, cellH };

      ctx.fillStyle = '#08080b';
      ctx.fillRect(0, 0, width, height);

      if (!frames.length || !bins) {
        ctx.fillStyle = '#64748b';
        ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'center';
        ctx.fillText('Collecting order-book snapshots — the first frame appears within a few minutes', width / 2, height / 2);
        return;
      }

      let maxV = 1;
      for (const f of frames) {
        for (const [, v] of f.bid) if (v > maxV) maxV = v;
        for (const [, v] of f.ask) if (v > maxV) maxV = v;
      }

      for (let c = 0; c < frames.length; c++) {
        const f = frames[c];
        const x = left + c * cellW;
        for (const [idx, v] of f.bid) {
          if (v <= 0 || idx < 0 || idx >= bins) continue;
          const y = top + plotH - (idx + 1) * cellH;
          const alpha = Math.min(0.95, Math.pow(v / maxV, 0.55) * 1.05);
          ctx.fillStyle = `rgba(16,185,129,${alpha})`;
          ctx.fillRect(x, y, cellW + 1, cellH + 1);
        }
        for (const [idx, v] of f.ask) {
          if (v <= 0 || idx < 0 || idx >= bins) continue;
          const y = top + plotH - (idx + 1) * cellH;
          const alpha = Math.min(0.95, Math.pow(v / maxV, 0.55) * 1.05);
          ctx.fillStyle = `rgba(244,63,94,${alpha})`;
          ctx.fillRect(x, y, cellW + 1, cellH + 1);
        }
      }

      // Distance labels.
      ctx.font = '9px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (const pct of [-rangePct, -rangePct / 2, 0, rangePct / 2, rangePct]) {
        const frac = (pct + rangePct) / (rangePct * 2);
        const y = top + plotH - frac * plotH;
        ctx.strokeStyle = 'rgba(255,255,255,0.05)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(left, y);
        ctx.lineTo(left + plotW, y);
        ctx.stroke();
        ctx.fillStyle = '#64748b';
        ctx.fillText(`${pct > 0 ? '+' : ''}${pct.toFixed(0)}%`, left - 6, y);
      }

      // Mid line.
      const midY = top + plotH - 0.5 * plotH;
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(left, midY);
      ctx.lineTo(left + plotW, midY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Time labels.
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      const span = frames[frames.length - 1].t - frames[0].t;
      [0, Math.floor(frames.length / 2), frames.length - 1].forEach(i => {
        const x = left + (i + 0.5) * cellW;
        ctx.fillStyle = '#64748b';
        ctx.fillText(when(frames[i].t, span), x, top + plotH + 7);
      });

      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.strokeRect(left, top, plotW, plotH);
    };

    const schedule = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(draw);
    };
    schedule();
    const ro = new ResizeObserver(schedule);
    ro.observe(wrap);
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('resize', schedule);
    };
  }, [frames, bins, rangePct, height]);

  const onMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!onHover) return;
    const canvas = canvasRef.current;
    const L = layoutRef.current;
    if (!canvas || !L || !frames.length) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    if (x < L.left || x > L.left + L.plotW || y < L.top || y > L.top + L.plotH) {
      onHover(null);
      return;
    }
    const c = Math.min(frames.length - 1, Math.max(0, Math.floor((x - L.left) / L.cellW)));
    const bin = Math.min(bins - 1, Math.max(0, Math.floor((L.top + L.plotH - y) / L.cellH)));
    const f = frames[c];
    const bid = f.bid.find(([i]) => i === bin)?.[1] || 0;
    const ask = f.ask.find(([i]) => i === bin)?.[1] || 0;
    const usd = bid >= ask ? bid : ask;
    onHover({
      t: f.t,
      bin,
      distancePct: (bin / bins) * rangePct * 2 - rangePct,
      side: bid === 0 && ask === 0 ? null : bid >= ask ? 'bid' : 'ask',
      usd,
    });
  };

  return (
    <div ref={wrapRef} className={className}>
      <canvas ref={canvasRef} onMouseMove={onMove} onMouseLeave={() => onHover?.(null)} className="block w-full cursor-crosshair" />
      <div className="mt-1 flex items-center gap-3 font-mono text-[8px] text-slate-600">
        <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> bids</span>
        <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-rose-500" /> asks</span>
        <span className="ml-auto">white line = mid</span>
      </div>
    </div>
  );
};

export default BookMapHeatmap;
