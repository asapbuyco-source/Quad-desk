import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { CandleData, TradeSignal, PriceLevel, LiquidityState, RegimeState, PeriodType, BotTrade, BotSettingsState } from '../types';
import { PanelRight, Rocket, Loader2, Clock, X, GripVertical, ChevronDown, ChevronUp, Maximize2, Minimize2, Bot, RotateCcw } from 'lucide-react';
import { useLightweightChart } from '../hooks/useChart';
import { useChartDrawings, DrawingPoint } from '../hooks/useChartDrawings';
import { DrawingToolbar } from './DrawingToolbar';
import { DrawingCanvasOverlay } from './DrawingCanvasOverlay';

interface PriceChartProps {
    data: CandleData[];
    signals?: TradeSignal[];
    levels?: PriceLevel[];
    aiScanResult?: any;
    liquidity?: LiquidityState;
    regime?: RegimeState;
    onScan?: () => void;
    isScanning?: boolean;
    showZScore?: boolean;
    showLevels?: boolean;
    showSignals?: boolean;
    children?: React.ReactNode;
    onToggleSidePanel?: () => void;
    isSidePanelOpen?: boolean;
    interval?: string;
    onIntervalChange?: (interval: string) => void;
    currentPeriod?: PeriodType;
    botTrades?: BotTrade[];
    botSettings?: BotSettingsState;
}

const TEXT_MUTED = '#71717a';
const TEXT_DIM = '#8b949e';
const BORDER_COLOR = 'rgba(255,255,255,0.06)';
const GRID_COLOR = 'rgba(255,255,255,0.04)';
const UP_COLOR = '#10b981';
const DOWN_COLOR = '#f43f5e';
const UP_VOL = 'rgba(16,185,129,0.55)';
const DOWN_VOL = 'rgba(244,63,94,0.50)';

const isValid = (n: number | undefined | null): boolean => typeof n === 'number' && !isNaN(n);

const PriceChart: React.FC<PriceChartProps> = ({
    data,
    signals = [],
    levels = [],
    aiScanResult,
    liquidity,
    botTrades = [],
    botSettings,
    onScan,
    isScanning,
    showLevels = true,
    showSignals = true,
    showZScore = false,
    children,
    onToggleSidePanel,
    isSidePanelOpen,
    interval = '1m',
    onIntervalChange,
    currentPeriod = '20-PERIOD'
}) => {
    const chartContainerRef = useRef<HTMLDivElement>(null);
    const chart = useLightweightChart(chartContainerRef);
    const prevDataLenRef = useRef(0);
    const hasSetOptionRef = useRef(false);

    // Verdict panel state
    const [verdictVisible, setVerdictVisible] = useState(false);
    const [verdictCollapsed, setVerdictCollapsed] = useState(false);
    const [verdictExpanded, setVerdictExpanded] = useState(false);
    const [verdictPos, setVerdictPos] = useState({ x: 16, y: 130 });
    const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
    const verdictPanelRef = useRef<HTMLDivElement>(null);
    const prevScanResultRef = useRef<any>(null);

    // Drawing state
    const {
        drawings,
        activeTool,
        setActiveTool,
        selectedId,
        setSelectedId,
        activeColor,
        setActiveColor,
        inProgress,
        startDrawing,
        previewDrawing,
        completeDrawing,
        deleteSelected,
        clearAll,
        cancelDrawing,
        isDrawing
    } = useChartDrawings();

    const [hoveredData, setHoveredData] = useState<any>(null);

    // Convert mouse event coordinates to time & price using ECharts
    const getChartPoint = useCallback((e: React.MouseEvent<HTMLDivElement>): DrawingPoint | null => {
        if (!chart || !chartContainerRef.current) return null;
        const rect = chartContainerRef.current.getBoundingClientRect();
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;

        try {
            const dataCoord = chart.convertFromPixel({ xAxisIndex: 0, yAxisIndex: 0 }, [px, py]);
            if (!dataCoord || isNaN(dataCoord[0]) || isNaN(dataCoord[1])) return null;
            return { time: dataCoord[0], price: dataCoord[1] };
        } catch {
            return null;
        }
    }, [chart]);

    const handleChartPointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
        if (activeTool === 'select') return;
        if ((e.target as HTMLElement)?.closest?.('[data-chart-ui]')) return;
        const pt = getChartPoint(e);
        if (!pt) return;

        if (!isDrawing) {
            startDrawing(pt);
        } else {
            completeDrawing(pt);
        }
    }, [activeTool, isDrawing, getChartPoint, startDrawing, completeDrawing]);

    const handleChartPointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
        if (!isDrawing) return;
        const pt = getChartPoint(e);
        if (!pt) return;
        previewDrawing(pt);
    }, [isDrawing, getChartPoint, previewDrawing]);

    // Hit-test saved drawings in pixel space so Select can actually pick them.
    const pickDrawingAt = useCallback((clientX: number, clientY: number): string | null => {
        if (!chart || !chartContainerRef.current) return null;
        const rect = chartContainerRef.current.getBoundingClientRect();
        const px = clientX - rect.left;
        const py = clientY - rect.top;
        const toPx = (p: DrawingPoint): { x: number; y: number } | null => {
            try {
                const c = chart.convertToPixel({ xAxisIndex: 0, yAxisIndex: 0 }, [p.time, p.price]);
                return c && !isNaN(c[0]) && !isNaN(c[1]) ? { x: c[0], y: c[1] } : null;
            } catch { return null; }
        };
        const segDist = (p: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }) => {
            const dx = b.x - a.x, dy = b.y - a.y;
            const len = dx * dx + dy * dy;
            if (!len) return Math.hypot(p.x - a.x, p.y - a.y);
            const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len));
            return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
        };

        let best: string | null = null;
        let bestDist = 12;
        for (const d of drawings) {
            const pts = d.points.map(toPx).filter(Boolean) as { x: number; y: number }[];
            if (!pts.length) continue;
            let dist = Infinity;
            if (d.type === 'hline') dist = Math.abs(py - pts[0].y);
            else if (d.type === 'vline') dist = Math.abs(px - pts[0].x);
            else if (d.type === 'text') dist = Math.hypot(px - pts[0].x, py - pts[0].y);
            else if (d.type === 'rect' && pts.length > 1) {
                const a = pts[0], b = pts[1];
                const inside = px >= Math.min(a.x, b.x) - 5 && px <= Math.max(a.x, b.x) + 5
                    && py >= Math.min(a.y, b.y) - 5 && py <= Math.max(a.y, b.y) + 5;
                dist = inside ? 0 : Math.min(
                    segDist({ x: px, y: py }, a, { x: b.x, y: a.y }),
                    segDist({ x: px, y: py }, a, { x: a.x, y: b.y }),
                    segDist({ x: px, y: py }, b, { x: b.x, y: a.y }),
                    segDist({ x: px, y: py }, b, { x: a.x, y: b.y }),
                );
            } else if (pts.length > 1) {
                dist = segDist({ x: px, y: py }, pts[0], pts[1]);
            }
            if (dist < bestDist) { bestDist = dist; best = d.id; }
        }
        return best;
    }, [chart, drawings]);

    useEffect(() => {
        if (!chart) return;
        const onClick = (params: any) => {
            if (activeTool !== 'select') return;
            const ev = params?.event?.event;
            if (ev?.clientX == null || ev?.clientY == null) return;
            setSelectedId(pickDrawingAt(ev.clientX, ev.clientY));
        };
        chart.on('click', onClick);
        return () => { chart.off('click', onClick); };
    }, [chart, activeTool, pickDrawingAt, setSelectedId]);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            const tag = (e.target as HTMLElement | null)?.tagName;
            if (tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement | null)?.isContentEditable) return;
            if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
                e.preventDefault();
                deleteSelected();
            } else if (e.key === 'Escape') {
                cancelDrawing();
                setActiveTool('select');
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [selectedId, deleteSelected, cancelDrawing, setActiveTool]);

    const handleChartContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
        if (activeTool === 'select') return;
        if ((e.target as HTMLElement)?.closest?.('[data-chart-ui]')) return;
        e.preventDefault();
        cancelDrawing();
        setActiveTool('select');
    };

    useEffect(() => {
        if (aiScanResult && aiScanResult !== prevScanResultRef.current) {
            prevScanResultRef.current = aiScanResult;
            setVerdictVisible(true);
            setVerdictCollapsed(false);
            setVerdictExpanded(false);
            setVerdictPos({ x: 16, y: 130 });
        }
    }, [aiScanResult]);

    const startDrag = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
        const target = e.currentTarget;
        target.setPointerCapture(e.pointerId);
        dragRef.current = { startX: e.clientX, startY: e.clientY, origX: verdictPos.x, origY: verdictPos.y };
    }, [verdictPos]);

    const onDrag = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
        if (!dragRef.current) return;
        const dx = e.clientX - dragRef.current.startX;
        const dy = e.clientY - dragRef.current.startY;
        const container = chartContainerRef.current?.parentElement;
        const panelW = verdictPanelRef.current?.offsetWidth || 260;
        const panelH = verdictPanelRef.current?.offsetHeight || 180;
        const maxX = (container?.clientWidth || 600) - panelW - 8;
        const maxY = (container?.clientHeight || 400) - panelH - 8;
        setVerdictPos({
            x: Math.max(8, Math.min(maxX, dragRef.current.origX + dx)),
            y: Math.max(50, Math.min(maxY, dragRef.current.origY + dy)),
        });
    }, []);

    const stopDrag = useCallback(() => { dragRef.current = null; }, []);

    // ECharts option builder
    useEffect(() => {
        if (!chart || data.length === 0) return;

        const tsData = data.map(c => [c.time * 1000, c.open, c.close, c.low, c.high] as [number, number, number, number, number]);
        const volData = data.map(c => [c.time * 1000, c.volume, c.close >= c.open ? 1 : -1] as [number, number, number]);

        const series: any[] = [
            {
                name: 'Price',
                type: 'candlestick',
                xAxisIndex: 0,
                yAxisIndex: 0,
                data: tsData,
                itemStyle: {
                    color: UP_COLOR,
                    color0: DOWN_COLOR,
                    borderColor: UP_COLOR,
                    borderColor0: DOWN_COLOR,
                },
                markPoint: {
                    data: [] as any[],
                    symbol: 'pin',
                    symbolSize: 42,
                    label: { show: true, fontSize: 9, color: '#e4e4e7', distance: 8, fontWeight: 'bold' },
                    emphasis: { label: { fontSize: 12, fontWeight: 'bold' }, itemStyle: { shadowBlur: 10, shadowColor: 'rgba(0,0,0,0.5)' } },
                },
                markLine: {
                    silent: true,
                    symbol: 'none',
                    data: [] as any[],
                    lineStyle: { type: 'dashed', width: 1 },
                },
            },
            {
                name: 'Volume',
                type: 'bar',
                xAxisIndex: 1,
                yAxisIndex: 1,
                data: volData,
                itemStyle: {
                    color: (p: any) => (p.data?.[2] ?? 0) >= 0 ? UP_VOL : DOWN_VOL,
                },
            },
        ];

        // Z-Score bands
        if (showZScore) {
            const bandOpts: Array<{ field: keyof CandleData; color: string; dash: boolean }> = [
                { field: 'zScoreUpper2', color: 'rgba(244,63,94,0.5)', dash: false },
                { field: 'zScoreUpper1', color: 'rgba(249,115,22,0.4)', dash: true },
                { field: 'zScoreLower1', color: 'rgba(59,130,246,0.4)', dash: true },
                { field: 'zScoreLower2', color: 'rgba(16,185,129,0.5)', dash: false },
            ];
            for (const b of bandOpts) {
                const lineData = data
                    .filter(c => isValid(c[b.field]) && (c[b.field] as number) > 0)
                    .map(c => [c.time * 1000, c[b.field] as number]);
                if (lineData.length > 0) {
                    series.push({
                        type: 'line',
                        xAxisIndex: 0,
                        yAxisIndex: 0,
                        data: lineData,
                        showSymbol: false,
                        lineStyle: { color: b.color, width: 1, type: b.dash ? 'dashed' : 'solid' },
                        silent: true,
                    });
                }
            }
        }

        // ADX
        const adxData = data.filter(c => isValid(c.adx)).map(c => [c.time * 1000, c.adx ?? 0]);
        if (adxData.length > 0) {
            series.push({
                type: 'line',
                xAxisIndex: 0,
                yAxisIndex: 2,
                data: adxData,
                showSymbol: false,
                lineStyle: { color: '#a855f7', width: 1.5 },
                silent: true,
            });
        }

        // Signals
        if (showSignals && signals.length > 0) {
            const markData = signals
                .filter(s => isValid(s.price) && (typeof s.time === 'number' ? s.time > 0 : !!s.time))
                .map(s => {
                    const signalTime = typeof s.time === 'number' ? s.time * 1000 : new Date(s.time).getTime();
                    const isBuy = s.type === 'ENTRY_LONG';
                    const isExit = s.type === 'EXIT_PROFIT' || s.type === 'EXIT_LOSS';
                    return {
                        name: s.type,
                        coord: [signalTime, s.price],
                        value: s.type,
                        symbol: isExit ? 'arrow' : 'triangle',
                        symbolRotate: s.type === 'ENTRY_SHORT' || s.type === 'EXIT_LOSS' ? 180 : 0,
                        itemStyle: {
                            color: isBuy || s.type === 'EXIT_PROFIT' ? UP_COLOR : DOWN_COLOR,
                        },
                        label: {
                            show: true,
                            formatter: s.label?.substring(0, 4) || s.type.substring(0, 4),
                            fontSize: 8,
                            color: '#e4e4e7',
                            distance: 6,
                        },
                    };
                });
            series[0].markPoint.data.push(...markData);
        }

        // Price levels
        if (showLevels && levels.length > 0 && series[0]?.markLine) {
            const levelLines = levels
                .filter(l => isValid(l.price))
                .map(l => ({
                    yAxis: l.price,
                    name: l.type,
                    label: { show: true, formatter: l.type, fontSize: 9, color: '#e4e4e7' },
                    lineStyle: {
                        color: l.type === 'ENTRY' ? '#3b82f6' :
                               l.type === 'STOP_LOSS' ? '#f43f5e' :
                               l.type === 'TAKE_PROFIT' ? '#10b981' :
                               l.type === 'SUPPORT' ? '#10b981' :
                               l.type === 'RESISTANCE' ? '#f43f5e' : '#71717a',
                        width: l.type === 'ENTRY' || l.type === 'STOP_LOSS' || l.type === 'TAKE_PROFIT' ? 2 : 1,
                        type: l.type?.includes('TACTICAL') ? 'dotted' : 'dashed',
                    },
                }));
            series[0].markLine.data.push(...levelLines);
        }

        // Liquidity sweeps
        if (liquidity && liquidity.sweeps.length > 0) {
            const sweepMarks = liquidity.sweeps
                .map(s => {
                    const st = typeof s.candleTime === 'number' ? s.candleTime : new Date(s.candleTime).getTime() / 1000;
                    const matchCandle = data.find(c => Math.abs(c.time - st) < 1);
                    const sweepPrice = s.price || (matchCandle?.close ?? 0);
                    if (sweepPrice <= 0) return null;
                    return {
                        name: 'SWEEP',
                        coord: [st * 1000, sweepPrice],
                        symbol: 'arrow',
                        symbolRotate: s.side === 'BUY' ? 0 : 180,
                        symbolSize: 10,
                        itemStyle: { color: s.side === 'BUY' ? '#059669' : '#e11d48' },
                    };
                })
                .filter(Boolean) as any[];
            series[0].markPoint.data.push(...sweepMarks);
        }

        // Bot trade markers
        if (botTrades && botTrades.length > 0) {
            const tradeMarks = botTrades
                .filter(t => t.entry_price > 0 && t.ts_ms > 0)
                .map(t => {
                    const isWin = t.result === 'WIN';
                    const isOpen = !t.result;
                    return {
                        name: t.verdict || 'trade',
                        coord: [t.ts_ms, t.entry_price],
                        symbol: 'circle',
                        symbolSize: 10,
                        itemStyle: { color: isOpen ? '#f59e0b' : isWin ? UP_COLOR : DOWN_COLOR },
                        label: {
                            show: true,
                            formatter: isOpen ? '▶' : isWin ? '✓' : '✗',
                            fontSize: 8,
                            color: '#e4e4e7',
                            position: 'top',
                            distance: 3,
                        },
                    };
                });
            series[0].markPoint.data.push(...tradeMarks);
        }

        // BOS / FVG from liquidity
        if (liquidity) {
            const bosMarks: any[] = [];
            for (const b of (liquidity.bos || [])) {
                const bt = typeof b.candleTime === 'number' ? b.candleTime : new Date(b.candleTime).getTime() / 1000;
                bosMarks.push({
                    name: 'BOS',
                    coord: [bt * 1000, b.price],
                    symbol: 'triangle',
                    symbolRotate: b.direction === 'BULLISH' ? 0 : 180,
                    symbolSize: 8,
                    itemStyle: { color: b.direction === 'BULLISH' ? '#10b981' : '#f43f5e' },
                });
            }
            series[0].markPoint.data.push(...bosMarks);
        }

        // Preserve the user's pan/zoom across live data updates.
        let prevZoom: any = null;
        try { prevZoom = chart.getOption()?.dataZoom?.[0] || null; } catch { /* ignore */ }
        const zoomStart = prevZoom?.start ?? (data.length > 60 ? 50 : 0);
        const zoomEnd = prevZoom?.end ?? 100;

        const option: any = {
            backgroundColor: 'transparent',
            animation: data.length < 50,
            dataZoom: [
                {
                    type: 'inside',
                    xAxisIndex: [0, 1],
                    start: zoomStart,
                    end: zoomEnd,
                    zoomOnMouseWheel: true,
                    moveOnMouseMove: activeTool === 'select',
                    moveOnMouseWheel: false,
                    zoomOnTouch: activeTool === 'select',
                },
                {
                    type: 'slider',
                    xAxisIndex: [0, 1],
                    start: zoomStart,
                    end: zoomEnd,
                    height: 18,
                    bottom: 6,
                    borderColor: 'rgba(255,255,255,0.06)',
                    fillerColor: 'rgba(59,130,246,0.1)',
                    handleStyle: { color: '#3b82f6' },
                    textStyle: { color: '#71717a', fontSize: 8 },
                },
            ],
            tooltip: {
                trigger: 'axis',
                axisPointer: { type: 'cross' },
                backgroundColor: 'rgba(9,9,11,0.95)',
                borderColor: BORDER_COLOR,
                borderWidth: 1,
                textStyle: { color: '#e4e4e7', fontFamily: 'JetBrains Mono', fontSize: 10 },
                formatter: (params: any[]) => {
                    if (!params || !params[0]) return '';
                    const p = params[0];
                    const values = p.data ?? p.value ?? [];
                    const t = values[0] ? new Date(values[0]).toLocaleString() : '';
                    const o = values[1]?.toFixed(2) ?? '—';
                    const c = values[2]?.toFixed(2) ?? '—';
                    const l = values[3]?.toFixed(2) ?? '—';
                    const h = values[4]?.toFixed(2) ?? '—';
                    const vol = params.find(x => x.seriesName === 'Volume')?.data?.[1];
                    const z = botSettings?.currentZScore?.toFixed(2) ?? '—';
                    const regime = botSettings?.currentRegime || '—';
                    const b = ((botSettings?.currentBayes ?? 0.5) * 100).toFixed(0);
                    const oiZ = botSettings?.oiZScore?.toFixed(1) ?? '—';
                    const oiD = (botSettings?.oiDelta5mPct ?? 0).toFixed(2);
                    const sig = botSettings?.lastSignal || 'WAIT';
                    return [
                        `<span style="color:${TEXT_DIM}">${t}</span>`,
                        `<span style="color:#e4e4e7;font-weight:bold">O <span style="color:${TEXT_DIM}">${o}</span>  H <span style="color:#e4e4e7">${h}</span>  L <span style="color:#e4e4e7">${l}</span>  C <span style="color:${c >= o ? UP_COLOR : DOWN_COLOR};font-weight:bold">${c}</span></span>`,
                        vol != null ? `<span style="color:${TEXT_DIM}">Vol ${(vol / 1000).toFixed(1)}K</span>` : '',
                        `<span style="color:#484f58;font-size:9px">${regime} · Z ${z} · B ${b}% · OIZ ${oiZ} · Δ${oiD}% · ${sig}</span>`,
                    ].filter(Boolean).join('<br/>');
                },
            },
            grid: [
                { left: 8, right: 12, top: 16, bottom: 36, height: '55%' },
                { left: 8, right: 12, top: '68%', height: '14%' },
            ],
            graphic: (() => {
                const lastC = data[data.length - 1];
                const firstC = data[0];
                const price = lastC?.close ?? 0;
                const change = firstC?.close ? ((price - firstC.close) / firstC.close * 100) : 0;
                return [{
                    type: 'group', left: 8, top: 8,
                    children: [
                        { type: 'rect', shape: { x: 0, y: 0, width: 118, height: 52 }, style: { fill: 'rgba(9,9,11,0.88)', stroke: 'rgba(255,255,255,0.08)', lineWidth: 1 } },
                        { type: 'text', left: 8, top: 4, style: { text: price.toFixed(1), fill: '#e4e4e7', font: 'bold 13px "JetBrains Mono"' } },
                        { type: 'text', left: 8, top: 22, style: { text: `${change >= 0 ? '+' : ''}${change.toFixed(2)}%`, fill: change >= 0 ? UP_COLOR : DOWN_COLOR, font: 'bold 10px "JetBrains Mono"' } },
                        { type: 'text', left: 8, top: 36, style: { text: `ATR ${((botSettings?.currentATR || 0) * 100).toFixed(2)}%`, fill: TEXT_DIM, font: '9px "JetBrains Mono"' } },
                    ],
                }];
            })(),
            xAxis: [
                {
                    type: 'time',
                    gridIndex: 0,
                    axisLine: { lineStyle: { color: BORDER_COLOR } },
                    axisTick: { show: false },
                    axisLabel: { color: TEXT_MUTED, fontSize: 9, fontFamily: 'JetBrains Mono' },
                    splitLine: { show: false },
                },
                {
                    type: 'time',
                    gridIndex: 1,
                    show: false,
                },
            ],
            yAxis: [
                {
                    type: 'value',
                    gridIndex: 0,
                    position: 'right',
                    axisLine: { show: false },
                    axisTick: { show: false },
                    axisLabel: { color: TEXT_MUTED, fontSize: 9, fontFamily: 'JetBrains Mono' },
                    splitLine: { lineStyle: { color: GRID_COLOR } },
                    scale: true,
                },
                {
                    type: 'value',
                    gridIndex: 1,
                    axisLine: { show: false },
                    axisTick: { show: false },
                    axisLabel: { color: TEXT_MUTED, fontSize: 8, fontFamily: 'JetBrains Mono', formatter: (v: number) => v > 1000 ? (v / 1000).toFixed(0) + 'K' : v },
                    splitLine: { show: false },
                },
                {
                    type: 'value',
                    gridIndex: 0,
                    show: false,
                    min: 0,
                    max: 100,
                },
            ],
            series,
        };

        // Only full replace on the first render; later merges preserve pan/zoom.
        const isFirst = !hasSetOptionRef.current;
        prevDataLenRef.current = data.length;
        hasSetOptionRef.current = true;
        chart.setOption(option, { notMerge: isFirst, lazyUpdate: true });

        // Tooltip listener
        const onMouseOver = (params: any) => {
            if (params.componentType === 'series' && params.seriesName === 'Price') {
                const vals = params.data ?? params.value ?? [];
                if (vals && vals.length >= 5) {
                    setHoveredData({
                        time: vals[0] / 1000,
                        open: vals[1],
                        close: vals[2],
                        low: vals[3],
                        high: vals[4],
                    });
                }
            }
        };
        const onMouseOut = () => setHoveredData(null);

        chart.on('mouseover', onMouseOver);
        chart.on('mouseout', onMouseOut);
        chart.on('globalout', onMouseOut);

        return () => {
            chart.off('mouseover', onMouseOver);
            chart.off('mouseout', onMouseOut);
            chart.off('globalout', onMouseOut);
        };
    }, [chart, data, showZScore, showSignals, showLevels, signals, levels, liquidity, botTrades, interval, activeTool]);

    // Adapt hovered volume from original data for tooltip display
    const hoveredWithVolume = useMemo(() => {
        if (!hoveredData) return null;
        const match = data.find(c => c.time === hoveredData.time);
        return { ...hoveredData, volume: match?.volume ?? 0, adx: match?.adx ?? 0 };
    }, [hoveredData, data]);

    const clearHover = useCallback(() => setHoveredData(null), []);

    // Verdict panel accent
    const isEntry = aiScanResult?.verdict?.toUpperCase?.() === 'BUY' || aiScanResult?.verdict?.toUpperCase?.() === 'LONG';
    const isExit = aiScanResult?.verdict?.toUpperCase?.() === 'SELL' || aiScanResult?.verdict?.toUpperCase?.() === 'SHORT';
    const accentColor = isEntry ? 'text-emerald-400 border-emerald-500/30' : isExit ? 'text-rose-400 border-rose-500/30' : 'text-amber-400 border-amber-500/30';
    const accentBg = isEntry ? 'bg-emerald-500/10' : isExit ? 'bg-rose-500/10' : 'bg-amber-500/10';
    const dotColor = isEntry ? 'bg-emerald-500' : isExit ? 'bg-rose-500' : 'bg-amber-500';
    const glow = isEntry ? 'shadow-[0_0_20px_rgba(16,185,129,0.15)]' : isExit ? 'shadow-[0_0_20px_rgba(244,63,94,0.15)]' : 'shadow-[0_0_20px_rgba(245,158,11,0.15)]';

    return (
        <div className="w-full h-full flex flex-col relative rounded-xl overflow-hidden bg-[#18181b]/50 select-none group">
            <div className="h-10 lg:h-12 flex items-center gap-2 px-2 border-b border-white/5 bg-white/[0.02] backdrop-blur-md z-20 shrink-0 w-full">
                <div className="flex-1 overflow-x-auto scrollbar-hide flex items-center gap-2 pr-4 min-w-0">
                    <div className="flex items-center gap-2 shrink-0">
                        <div className="flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
                            <span className="text-xs font-bold text-white whitespace-nowrap">
                                QUANT-DESK
                            </span>
                        </div>
                    </div>
                    <div className="flex items-center gap-1.5 bg-zinc-900/50 p-0.5 rounded-full border border-white/5">
                        {['1m', '5m', '15m', '1h', '4h', '1d'].map(tf => (
                            <button
                                key={tf}
                                onClick={() => onIntervalChange?.(tf)}
                                className={`
                                    px-2.5 py-1 rounded-full text-[9px] font-bold transition-all whitespace-nowrap
                                    ${interval === tf ? 'bg-brand-accent text-white shadow-sm' : 'text-zinc-500 hover:text-zinc-300 hover:bg-white/5'}
                                `}
                            >
                                {tf}
                            </button>
                        ))}
                    </div>
                    {children}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                    {chart && (
                        <button
                            onClick={() => chart.dispatchAction({ type: 'dataZoom', start: 0, end: 100 })}
                            title="Reset zoom"
                            aria-label="Reset chart zoom"
                            className="p-1.5 rounded-full text-slate-500 hover:text-white hover:bg-white/5 transition-colors"
                        >
                            <RotateCcw size={14} />
                        </button>
                    )}
                    {onScan && (
                        <button
                            onClick={onScan}
                            disabled={isScanning}
                            title="Run AI scan"
                            aria-label="Run AI scan"
                            className={`
                                flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[9px] font-bold uppercase tracking-wide transition-all border
                                ${isScanning
                                    ? 'bg-purple-500/20 text-purple-400 border-purple-500/30 cursor-wait'
                                    : 'bg-brand-accent/10 text-brand-accent border-brand-accent/20 hover:bg-brand-accent hover:text-white'}
                            `}
                        >
                            {isScanning ? <Loader2 size={10} className="animate-spin" /> : <Rocket size={10} />}
                            <span className="hidden sm:inline">{isScanning ? 'SCAN' : 'AI'}</span>
                        </button>
                    )}
                    {onToggleSidePanel && (
                        <button
                            onClick={onToggleSidePanel}
                            title={isSidePanelOpen ? 'Hide volume profile' : 'Show volume profile'}
                            aria-label={isSidePanelOpen ? 'Hide volume profile' : 'Show volume profile'}
                            className={`p-1.5 rounded-full text-[9px] font-bold transition-all border ${isSidePanelOpen ? 'bg-brand-accent/20 text-brand-accent border-brand-accent/30' : 'text-zinc-500 hover:text-zinc-300 border-transparent hover:bg-white/5'}`}
                        >
                            <PanelRight size={14} />
                        </button>
                    )}
                </div>
            </div>

            <div 
                className={`flex-1 w-full min-h-0 relative ${activeTool !== 'select' ? 'cursor-crosshair' : ''}`} 
                style={{ touchAction: activeTool === 'select' ? 'auto' : 'none' }}
                onClick={clearHover}
                onPointerDown={handleChartPointerDown}
                onPointerMove={handleChartPointerMove}
                onContextMenu={handleChartContextMenu}
            >
                <div ref={chartContainerRef} className="w-full h-full" />

                {/* Drawing Toolbar (TradingView style) */}
                <DrawingToolbar
                    activeTool={activeTool}
                    onSelectTool={setActiveTool}
                    activeColor={activeColor}
                    onSelectColor={setActiveColor}
                    selectedId={selectedId}
                    onDeleteSelected={deleteSelected}
                    onClearAll={clearAll}
                    drawingCount={drawings.length}
                />

                {/* Interactive Drawing Overlay Canvas */}
                <DrawingCanvasOverlay
                    drawings={drawings}
                    inProgress={inProgress}
                    selectedId={selectedId}
                    onSelectDrawing={setSelectedId}
                    chart={chart}
                />

                {chart && data.length === 0 && (
                    <div className="absolute inset-0 flex items-center justify-center bg-[#0d1117]/60 z-30">
                        <div className="flex flex-col items-center gap-2">
                            <div className="w-5 h-5 border-2 border-brand-accent border-t-transparent rounded-full animate-spin" />
                            <span className="text-[11px] font-mono text-zinc-400">Loading {interval}...</span>
                        </div>
                    </div>
                )}

                {/* Tooltip - positioned top-2 right-2 to avoid clashing with price/bias graphics */}
                {hoveredWithVolume && (
                    <div className="absolute top-2 right-2 z-50 pointer-events-none bg-[#09090b]/90 backdrop-blur-md border border-white/10 p-2 rounded-lg shadow-xl max-w-[140px] sm:max-w-none">
                        <div className="flex items-center gap-2 mb-1 border-b border-white/5 pb-1">
                            <Clock size={10} className="text-zinc-500" />
                            <span className="text-[10px] font-mono text-zinc-400">
                                {hoveredWithVolume.time && typeof hoveredWithVolume.time === 'number'
                                    ? new Date(hoveredWithVolume.time * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                                    : '-'}
                            </span>
                        </div>
                        <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[10px] font-mono">
                            <span className="text-zinc-600">O</span>
                            <span className={hoveredWithVolume.close >= hoveredWithVolume.open ? "text-emerald-400" : "text-rose-400"}>
                                {isValid(hoveredWithVolume.open) ? hoveredWithVolume.open.toFixed(1) : '-'}
                            </span>
                            <span className="text-zinc-600">H</span>
                            <span className="text-zinc-400">{isValid(hoveredWithVolume.high) ? hoveredWithVolume.high.toFixed(1) : '-'}</span>
                            <span className="text-zinc-600">L</span>
                            <span className="text-zinc-400">{isValid(hoveredWithVolume.low) ? hoveredWithVolume.low.toFixed(1) : '-'}</span>
                            <span className="text-zinc-600">C</span>
                            <span className={hoveredWithVolume.close >= hoveredWithVolume.open ? "text-emerald-400" : "text-rose-400"}>
                                {isValid(hoveredWithVolume.close) ? hoveredWithVolume.close.toFixed(1) : '-'}
                            </span>
                            <span className="text-zinc-600">V</span>
                            <span className="text-zinc-400">{hoveredWithVolume.volume ? (hoveredWithVolume.volume / 1000).toFixed(1) + 'K' : '-'}</span>
                        </div>
                        <div className="mt-1 pt-1 border-t border-white/5 text-[9px] text-zinc-600 font-mono text-right">
                            {currentPeriod}
                        </div>
                    </div>
                )}

                {/* AI Verdict Popup */}
                {verdictVisible && aiScanResult && (
                    (() => {
                        return (
                            <div
                                ref={verdictPanelRef}
                                data-chart-ui="true"
                                style={{ left: verdictPos.x, top: verdictPos.y, width: verdictExpanded ? 340 : 260, zIndex: 60 }}
                                className={`absolute select-none rounded-xl border border-white/10 bg-[#0a0a0f]/95 backdrop-blur-xl ${glow} flex flex-col overflow-hidden`}
                            >
                                <div
                                    onPointerDown={startDrag}
                                    onPointerMove={onDrag}
                                    onPointerUp={stopDrag}
                                    style={{ touchAction: 'none', cursor: 'grab' }}
                                    className="flex items-center gap-2 px-2 py-1.5 bg-white/[0.04] border-b border-white/5 shrink-0"
                                >
                                    <GripVertical size={12} className="text-zinc-600 shrink-0" />
                                    <div className={`w-1.5 h-1.5 rounded-full ${dotColor} animate-pulse shrink-0`} />
                                    <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400 flex-1 truncate">AI VERDICT</span>
                                    <button onClick={() => setVerdictExpanded(p => !p)} className="p-0.5 rounded text-zinc-500 hover:text-zinc-200 transition-colors">
                                        {verdictExpanded ? <Minimize2 size={11} /> : <Maximize2 size={11} />}
                                    </button>
                                    <button onClick={() => setVerdictCollapsed(p => !p)} className="p-0.5 rounded text-zinc-500 hover:text-zinc-200 transition-colors">
                                        {verdictCollapsed ? <ChevronDown size={11} /> : <ChevronUp size={11} />}
                                    </button>
                                    <button onClick={() => setVerdictVisible(false)} className="p-0.5 rounded text-zinc-500 hover:text-rose-400 transition-colors">
                                        <X size={11} />
                                    </button>
                                </div>
                                {!verdictCollapsed && (
                                    <div className="overflow-y-auto p-3 space-y-2" style={{ maxHeight: verdictExpanded ? 480 : 220 }}>
                                        <div className="flex items-center gap-2">
                                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest border ${accentColor} ${accentBg}`}>
                                                {aiScanResult.verdict}
                                            </span>
                                            {aiScanResult.confidence != null && (
                                                <span className="text-[10px] font-mono text-zinc-400">
                                                    {typeof aiScanResult.confidence === 'number' ? (aiScanResult.confidence * 100).toFixed(1) + '%' : aiScanResult.confidence}
                                                </span>
                                            )}
                                        </div>
                                        {aiScanResult.analysis && (
                                            <p className="text-[10px] text-zinc-300 leading-relaxed italic border-l-2 border-white/10 pl-2">
                                                {aiScanResult.analysis}
                                            </p>
                                        )}
                                        {(aiScanResult.risk_reward_ratio || aiScanResult.entry_price || aiScanResult.support) && (
                                            <div className="space-y-1 pt-1 border-t border-white/5">
                                                {aiScanResult.risk_reward_ratio && (
                                                    <div className="flex justify-between text-[10px]">
                                                        <span className="text-zinc-500">R:R Ratio</span>
                                                        <span className={`font-mono font-bold ${aiScanResult.risk_reward_ratio >= 2 ? 'text-emerald-400' : 'text-rose-400'}`}>
                                                            {aiScanResult.risk_reward_ratio.toFixed(2)}
                                                        </span>
                                                    </div>
                                                )}
                                                {aiScanResult.entry_price && (
                                                    <div className="flex justify-between text-[10px]">
                                                        <span className="text-zinc-500">Entry</span>
                                                        <span className="font-mono text-zinc-200">{Number(aiScanResult.entry_price).toFixed(1)}</span>
                                                    </div>
                                                )}
                                                {aiScanResult.stop_loss && (
                                                    <div className="flex justify-between text-[10px]">
                                                        <span className="text-zinc-500">Stop</span>
                                                        <span className="font-mono text-rose-400">{Number(aiScanResult.stop_loss).toFixed(1)}</span>
                                                    </div>
                                                )}
                                                {aiScanResult.take_profit && (
                                                    <div className="flex justify-between text-[10px]">
                                                        <span className="text-zinc-500">Target</span>
                                                        <span className="font-mono text-emerald-400">{Number(aiScanResult.take_profit).toFixed(1)}</span>
                                                    </div>
                                                )}
                                                {aiScanResult.support && (
                                                    <div className="flex justify-between text-[10px]">
                                                        <span className="text-zinc-500">Support</span>
                                                        <span className="font-mono text-zinc-400">{Number(aiScanResult.support).toFixed(1)}</span>
                                                    </div>
                                                )}
                                                {aiScanResult.resistance && (
                                                    <div className="flex justify-between text-[10px]">
                                                        <span className="text-zinc-500">Resistance</span>
                                                        <span className="font-mono text-zinc-400">{Number(aiScanResult.resistance).toFixed(1)}</span>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })()
                )}

                {/* Animated bot heartbeat icon */}
                {botSettings && (
                    <div className="absolute bottom-[68px] right-3 z-20 pointer-events-none">
                        <div className="relative">
                            <div
                                className={`absolute -inset-1 rounded-full ${botSettings.status === 'ONLINE' ? 'bg-green-500/30' : 'bg-red-500/20'}`}
                                style={botSettings.status === 'ONLINE' ? { animation: 'bot-ping 1.5s ease-out infinite' } : {}}
                            />
                            <div
                                className={`absolute -inset-2 rounded-full border ${botSettings.status === 'ONLINE' ? 'border-green-500/30' : 'border-red-500/20'}`}
                                style={botSettings.status === 'ONLINE' ? { animation: 'bot-ring 2s ease-out infinite' } : {}}
                            />
                            <Bot size={18} className={`relative z-10 ${botSettings.status === 'ONLINE' ? 'text-green-400 animate-pulse' : 'text-red-500'}`} />
                        </div>
                    </div>
                )}

                {/* Bot reasoning bar — Redesigned with actionable pills and collapsible diagnostics */}
                {botSettings && (
                    <div className="absolute bottom-0 left-0 right-0 bg-[#09090b]/95 backdrop-blur-md border-t border-white/10 z-20 shadow-lg">
                        {/* Primary Actionable Row */}
                        <div className="flex items-center gap-2 px-3 py-1.5 text-[10px] font-mono border-b border-white/5">
                            <div className="flex items-center gap-1.5 shrink-0 bg-white/5 px-2 py-0.5 rounded-full border border-white/5">
                                <span className={`w-2 h-2 rounded-full shrink-0 ${botSettings.status === 'ONLINE' ? 'bg-emerald-400 animate-pulse' : 'bg-rose-500'}`} />
                                <span className="font-bold text-white uppercase text-[9px]">{botSettings.currentRegime || 'IDLE'}</span>
                            </div>

                            <span className={`px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider ${
                                botSettings.lastSignal === 'WAIT' ? 'bg-zinc-800 text-zinc-400' :
                                (botSettings.lastSignal || '').includes('BUY') || (botSettings.lastSignal || '').includes('LONG') ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 
                                'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                            }`}>
                                {botSettings.lastSignal || 'WAIT'}
                            </span>

                            {botSettings.lastUlis && botSettings.lastUlis !== '—' && (
                                <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold border ${
                                    botSettings.lastUlis === 'AVOID' || botSettings.lastUlis === 'UNWIND' ? 'bg-rose-950/60 text-rose-400 border-rose-800/50' :
                                    botSettings.lastUlis === 'CAUTION' ? 'bg-amber-950/60 text-amber-400 border-amber-800/50' :
                                    'bg-emerald-950/60 text-emerald-400 border-emerald-800/50'
                                }`}>
                                    {botSettings.lastUlis}
                                </span>
                            )}

                            <span className="text-[#38bdf8] truncate flex-1 ml-1 text-[10px] font-sans">
                                {botSettings.lastAnalysis || 'Analyzing order flow dynamics...'}
                            </span>

                            <div className="flex items-center gap-2 ml-auto shrink-0">
                                <span className="text-[10px] font-bold">
                                    PnL <span className={(botSettings.globalSessionPnl || 0) >= 0 ? 'text-emerald-400 font-black' : 'text-rose-400 font-black'}>
                                        ${(botSettings.globalSessionPnl || 0).toFixed(2)}
                                    </span>
                                </span>
                            </div>
                        </div>

                        {/* Secondary Context & Metrics Row */}
                        <div className="flex items-center gap-3 px-3 py-1 text-[9px] font-mono text-zinc-400 overflow-x-auto scrollbar-hide">
                            <span className="text-zinc-500">Z <span className={Math.abs(botSettings.currentZScore || 0) > 1.5 ? 'text-rose-400' : Math.abs(botSettings.currentZScore || 0) > 1.0 ? 'text-amber-400' : 'text-emerald-400'}>{(botSettings.currentZScore || 0) >= 0 ? '+' : ''}{botSettings.currentZScore?.toFixed(2) ?? '0.00'}</span></span>
                            <span>B <span className="text-white font-bold">{((botSettings.currentBayes ?? 0.5) * 100).toFixed(0)}%</span></span>
                            <span>OIZ <span className="text-zinc-300">{(botSettings.oiZScore || 0) >= 0 ? '+' : ''}{botSettings.oiZScore?.toFixed(1) ?? '—'}</span></span>
                            <span>Δ5 <span className={Math.abs(botSettings.oiDelta5mPct || 0) > 1 ? 'text-amber-400' : 'text-zinc-400'}>{(botSettings.oiDelta5mPct || 0) >= 0 ? '+' : ''}{botSettings.oiDelta5mPct?.toFixed(2) ?? '—'}%</span></span>
                            <span>RSI <span className="text-zinc-300">{botSettings.currentRSI?.toFixed(0) ?? '—'}</span></span>
                            <span>OFI <span className="text-zinc-300">{botSettings.currentOFI?.toFixed(2) ?? '—'}</span></span>
                            <span>ATR <span className="text-zinc-300">{((botSettings.currentATR || 0) * 100).toFixed(2)}%</span></span>
                            <span className="ml-auto text-zinc-500">{botSettings.totalTrades || 0} trades</span>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default PriceChart;
