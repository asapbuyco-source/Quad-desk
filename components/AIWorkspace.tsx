import React, { useState } from 'react';
import { Sparkles, CandlestickChart, Activity } from 'lucide-react';
import { PageHeader } from './Premium';
import AIChart from './AIChart';
import CVDChart from './CVDChart';
import AIChatPanel from './AIChatPanel';

const AIWorkspace: React.FC = () => {
  const [mode, setMode] = useState<'price' | 'cvd'>('price');

  return (
    <div className="h-full overflow-y-auto p-5 lg:p-6 pb-28 lg:pb-6">
      <div className="mx-auto max-w-7xl">
        <PageHeader
          icon={<Sparkles size={16} />}
          title="AI Workspace"
          badge="FREE"
          subtitle="Talk to the assistant about this chart, live cross-venue data, CVD and the terminal. It reads fresh data before every answer."
          live
        />
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-5">
          <div className="premium-card flex h-[460px] flex-col overflow-hidden lg:col-span-3 lg:h-[calc(100dvh-220px)] lg:min-h-[460px]">
            <div className="flex shrink-0 items-center gap-1 border-b border-white/5 px-2 py-1.5">
              <button
                onClick={() => setMode('price')}
                className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${mode === 'price' ? 'bg-white/10 text-white' : 'text-slate-500 hover:text-slate-300'}`}
              >
                <CandlestickChart size={12} /> Price
              </button>
              <button
                onClick={() => setMode('cvd')}
                className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${mode === 'cvd' ? 'bg-white/10 text-white' : 'text-slate-500 hover:text-slate-300'}`}
              >
                <Activity size={12} /> CVD
              </button>
            </div>
            <div className="min-h-0 flex-1">
              {mode === 'price' ? <AIChart /> : <CVDChart />}
            </div>
          </div>
          <div className="premium-card flex h-[600px] flex-col overflow-hidden lg:col-span-2 lg:h-[calc(100dvh-220px)] lg:min-h-[460px]">
            <AIChatPanel />
          </div>
        </div>
        <div className="mt-2 font-mono text-[9px] text-slate-600">
          Price and CVD from the live stream · Binance, Coinbase and Hyperliquid tape · assistant answers use cross-venue prices, funding, open interest, liquidations, positioning and options · not investment advice
        </div>
      </div>
    </div>
  );
};

export default AIWorkspace;
