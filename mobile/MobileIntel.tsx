import React, { useEffect, useState } from 'react';
import { ExternalLink, Newspaper } from 'lucide-react';
import { getJson } from './api';
import { Card, Empty, Label, MobilePage } from './MobileUI';

interface Article { title: string; source?: string; published_at?: string; sentiment?: number; url?: string }
interface Headlines { articles: Article[]; count: number; as_of: string }

const MobileIntel: React.FC<{ symbol: string; onBack: () => void }> = ({ symbol, onBack }) => {
  const [data, setData] = useState<Headlines | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const d = await getJson<Headlines>(`/headlines?symbol=${symbol}`, { ttlMs: 180000, timeoutMs: 20000 }).catch(() => null);
    setData(d);
    setLoading(false);
  };

  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [symbol]);

  const avg = data?.articles?.length
    ? data.articles.reduce((a, x) => a + (Number(x.sentiment) || 0), 0) / data.articles.length
    : null;

  return (
    <MobilePage title="Market Intel" subtitle={`${symbol} · headlines and sentiment`} onBack={onBack} onRefresh={load} loading={loading}>
      <Card>
        <div className="flex items-center justify-between">
          <Label>News sentiment</Label>
          <span className={`font-mono text-lg font-black ${avg == null ? 'text-slate-400' : avg > 0.05 ? 'text-emerald-400' : avg < -0.05 ? 'text-rose-400' : 'text-slate-300'}`}>
            {avg == null ? '—' : `${avg >= 0 ? '+' : ''}${avg.toFixed(2)}`}
          </span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/5">
          <div className={`h-full ${avg != null && avg < 0 ? 'bg-rose-500' : 'bg-emerald-500'}`} style={{ width: `${avg == null ? 50 : Math.min(100, Math.max(8, Math.abs(avg) * 100))}%` }} />
        </div>
        <div className="mt-1 font-mono text-[8px] text-slate-500">{data?.count || 0} headlines · source marketaux</div>
      </Card>

      <h2 className="mt-4 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400"><Newspaper size={12} /> Headlines</h2>
      <div className="mt-2 space-y-2">
        {(data?.articles || []).map((a, i) => (
          <a key={`${a.title}-${i}`} href={a.url || '#'} target="_blank" rel="noopener noreferrer"
            className="flex items-start justify-between gap-2 rounded-xl border border-white/5 bg-white/[0.03] p-3 active:bg-white/[0.06]">
            <div className="min-w-0">
              <div className="text-[12px] leading-snug text-slate-200">{a.title}</div>
              <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[8px] text-slate-500">
                <span>{a.source || 'news'}</span>
                {a.published_at && <span>{new Date(a.published_at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>}
                {a.sentiment != null && (
                  <span className={a.sentiment > 0.05 ? 'text-emerald-400' : a.sentiment < -0.05 ? 'text-rose-400' : 'text-slate-500'}>
                    {a.sentiment >= 0 ? '+' : ''}{Number(a.sentiment).toFixed(2)}
                  </span>
                )}
              </div>
            </div>
            <ExternalLink size={12} className="mt-0.5 shrink-0 text-slate-500" />
          </a>
        ))}
        {!data?.articles?.length && <Empty>{loading ? 'Loading headlines…' : 'No headlines returned.'}</Empty>}
      </div>
      <p className="mt-3 text-center font-mono text-[8px] text-slate-500">Recorded {data?.as_of || '—'} · not investment advice</p>
    </MobilePage>
  );
};

export default MobileIntel;
