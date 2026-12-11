"""LiqMap — estimated liquidation heatmap.

The colour field is an estimate of where leveraged positions would be forced
out. It is built from recorded open interest, the long/short account ratio and
a 5x–100x leverage distribution, not from an exchange liquidation order book.
The orange prints overlaid by the UI are real forced orders recorded by the
Binance and OKX collectors.
"""

from __future__ import annotations

import asyncio
import bisect
import math
import time
from datetime import datetime, timezone
from typing import Any, Dict, Iterable, List, Optional, Tuple

import httpx

BINANCE = "https://fapi.binance.com"
BYBIT = "https://api.bybit.com"

LEVERAGES = (5, 10, 25, 50, 100)
WEIGHTS = (0.32, 0.28, 0.20, 0.13, 0.07)
MMR = 0.005
ROWS = 120
MAX_PRINTS = 600

# key: (Binance period, frames, window minutes)
WINDOWS: Dict[str, Tuple[str, int, int]] = {
    "4h": ("15m", 16, 240),
    "12h": ("30m", 24, 720),
    "24h": ("1h", 24, 1440),
    "3d": ("1h", 72, 4320),
    "7d": ("2h", 84, 10080),
    "30d": ("4h", 180, 43200),
}

BYBIT_INTERVAL = {"15m": "15", "30m": "30", "1h": "60", "2h": "120", "4h": "240"}
BYBIT_OI_INTERVAL = {"15m": "15min", "30m": "30min", "1h": "1h", "2h": "2h", "4h": "4h"}
BYBIT_RATIO_PERIOD = {"15m": "15min", "30m": "30min", "1h": "1h", "2h": "1h", "4h": "4h"}

_CACHE: Dict[str, Tuple[float, Dict[str, Any]]] = {}
_CACHE_TTL = 90.0


def _f(value: Any, default: float = 0.0) -> float:
    try:
        v = float(value)
        return v if math.isfinite(v) else default
    except Exception:
        return default


def _clamp(value: float, lo: float, hi: float) -> float:
    return lo if value < lo else hi if value > hi else value


async def _json(client: httpx.AsyncClient, url: str, params: Dict[str, Any]) -> Any:
    r = await client.get(url, params=params)
    r.raise_for_status()
    return r.json()


def _pairs(rows: Iterable[Dict[str, Any]], ts_key: str, value_key: str) -> Tuple[List[int], List[float]]:
    out: List[Tuple[int, float]] = []
    for row in rows:
        try:
            t = int(row.get(ts_key) or 0)
            if t <= 0:
                continue
            out.append((t, _f(row.get(value_key))))
        except Exception:
            continue
    out.sort(key=lambda x: x[0])
    return [x[0] for x in out], [x[1] for x in out]


def _at(keys: List[int], values: List[float], t: int, default: float = 0.0) -> float:
    """Nearest value at or before t, falling back to the first value."""
    if not keys:
        return default
    i = bisect.bisect_right(keys, t) - 1
    if i < 0:
        i = 0
    return values[i]


async def _binance_frames(
    client: httpx.AsyncClient, symbol: str, period: str, limit: int
) -> Tuple[List[Dict[str, Any]], float, str]:
    oi, ratio, klines, mark = await asyncio.gather(
        _json(client, f"{BINANCE}/futures/data/openInterestHist", {"symbol": symbol, "period": period, "limit": limit}),
        _json(client, f"{BINANCE}/futures/data/globalLongShortAccountRatio", {"symbol": symbol, "period": period, "limit": limit}),
        _json(client, f"{BINANCE}/fapi/v1/klines", {"symbol": symbol, "interval": period, "limit": limit}),
        _json(client, f"{BINANCE}/fapi/v1/premiumIndex", {"symbol": symbol}),
        return_exceptions=True,
    )
    if isinstance(klines, Exception) or not isinstance(klines, list) or len(klines) < 2:
        raise RuntimeError("binance klines unavailable")
    if isinstance(oi, Exception) or not isinstance(oi, list) or not oi:
        raise RuntimeError("binance open interest unavailable")

    oi_usd_keys, oi_usd_vals = _pairs(oi, "timestamp", "sumOpenInterestValue")
    oi_qty_keys, oi_qty_vals = _pairs(oi, "timestamp", "sumOpenInterest")
    ratio_keys, ratio_vals = _pairs(ratio if isinstance(ratio, list) else [], "timestamp", "longAccount")

    frames: List[Dict[str, Any]] = []
    for k in klines[-limit:]:
        try:
            t = int(k[0])
            high = _f(k[2])
            low = _f(k[3])
            close = _f(k[4])
        except Exception:
            continue
        if close <= 0:
            continue
        oi_usd = _at(oi_usd_keys, oi_usd_vals, t)
        if oi_usd <= 0:
            oi_usd = _at(oi_qty_keys, oi_qty_vals, t) * close
        long_share = _clamp(_at(ratio_keys, ratio_vals, t, 0.5), 0.02, 0.98)
        frames.append({
            "t": t,
            "high": high,
            "low": low,
            "close": close,
            "oi_usd": oi_usd,
            "long_share": long_share,
        })

    if len(frames) < 2:
        raise RuntimeError("binance frames empty")

    price = _f(mark.get("markPrice")) if isinstance(mark, dict) else 0.0
    if price <= 0:
        price = frames[-1]["close"]
    return frames, price, "binance"


async def _bybit_frames(
    client: httpx.AsyncClient, symbol: str, period: str, limit: int
) -> Tuple[List[Dict[str, Any]], float, str]:
    interval = BYBIT_INTERVAL.get(period, "60")
    oi_interval = BYBIT_OI_INTERVAL.get(period, "1h")
    ratio_period = BYBIT_RATIO_PERIOD.get(period, "1h")
    klines, oi, ratio = await asyncio.gather(
        _json(client, f"{BYBIT}/v5/market/kline", {"category": "linear", "symbol": symbol, "interval": interval, "limit": limit}),
        _json(client, f"{BYBIT}/v5/market/open-interest", {"category": "linear", "symbol": symbol, "intervalTime": oi_interval, "limit": limit}),
        _json(client, f"{BYBIT}/v5/market/account-ratio", {"category": "linear", "symbol": symbol, "period": ratio_period, "limit": limit}),
        return_exceptions=True,
    )
    if isinstance(klines, Exception):
        raise RuntimeError("bybit klines unavailable")
    klist = list(((klines or {}).get("result") or {}).get("list") or [])
    klist.reverse()
    klist = klist[-limit:]
    if len(klist) < 2:
        raise RuntimeError("bybit frames empty")

    oilist = list((((oi or {}).get("result") or {}).get("list") or [])) if not isinstance(oi, Exception) else []
    oilist.reverse()
    oi_keys, oi_vals = _pairs(oilist, "timestamp", "openInterest")
    rlist = list((((ratio or {}).get("result") or {}).get("list") or [])) if not isinstance(ratio, Exception) else []
    rlist.reverse()
    ratio_keys, ratio_vals = _pairs(rlist, "timestamp", "buyRatio")

    frames: List[Dict[str, Any]] = []
    for k in klist:
        try:
            t = int(k[0])
            high = _f(k[2])
            low = _f(k[3])
            close = _f(k[4])
        except Exception:
            continue
        if close <= 0:
            continue
        oi_contracts = _at(oi_keys, oi_vals, t)
        frames.append({
            "t": t,
            "high": high,
            "low": low,
            "close": close,
            "oi_usd": oi_contracts * close,
            "long_share": _clamp(_at(ratio_keys, ratio_vals, t, 0.5), 0.02, 0.98),
        })

    if len(frames) < 2:
        raise RuntimeError("bybit frames empty")
    return frames, frames[-1]["close"], "bybit"


async def _load_frames(
    client: httpx.AsyncClient, symbol: str, period: str, limit: int
) -> Tuple[List[Dict[str, Any]], float, str]:
    try:
        frames, price, source = await _binance_frames(client, symbol, period, limit)
        if frames and price > 0:
            return frames, price, source
    except Exception:
        pass
    return await _bybit_frames(client, symbol, period, limit)


def _bucket(price: float, lo: float, hi: float) -> Optional[int]:
    if price < lo or price > hi or hi <= lo:
        return None
    i = int(round((price - lo) / (hi - lo) * (ROWS - 1)))
    return min(ROWS - 1, max(0, i))


# A leverage level is a distribution, not a single price. Spreading each level
# over five rows keeps the heatmap readable and stops it looking like stripes.
_BAND = ((-2, 0.10), (-1, 0.20), (0, 0.40), (1, 0.20), (2, 0.10))


def _spread(matrix: List[List[float]], idx: int, col: int, value: float) -> None:
    for offset, weight in _BAND:
        j = idx + offset
        if 0 <= j < ROWS:
            matrix[j][col] += value * weight


def _build_payload(
    frames: List[Dict[str, Any]],
    price: float,
    source: str,
    prints_all: Iterable[Dict[str, Any]],
    symbol: str,
    window: str,
    zoom_pct: float,
) -> Dict[str, Any]:
    zoom = 6.0 if zoom_pct <= 8 else 14.0
    lo = price * (1 - zoom / 100)
    hi = price * (1 + zoom / 100)
    rows = [lo + (hi - lo) * i / (ROWS - 1) for i in range(ROWS)]
    cols = [f["t"] for f in frames]

    long_m = [[0.0] * len(frames) for _ in range(ROWS)]
    short_m = [[0.0] * len(frames) for _ in range(ROWS)]

    for ci, frame in enumerate(frames):
        oi_usd = frame["oi_usd"]
        if oi_usd <= 0:
            continue
        ls = frame["long_share"]
        entry = frame["close"]
        for lev, weight in zip(LEVERAGES, WEIGHTS):
            notional = oi_usd * weight
            long_px = entry * (1 - 1 / lev + MMR)
            short_px = entry * (1 + 1 / lev - MMR)
            li = _bucket(long_px, lo, hi)
            si = _bucket(short_px, lo, hi)
            if li is not None:
                _spread(long_m, li, ci, notional * ls)
            if si is not None:
                _spread(short_m, si, ci, notional * (1 - ls))

    # The current profile is the rightmost column of the same model: forward
    # liquidation levels from the latest open interest and price, before the
    # price has reached them. Historical columns show the estimate at each hour.
    prof_long = [long_m[r][-1] for r in range(ROWS)]
    prof_short = [short_m[r][-1] for r in range(ROWS)]

    # Prefer the nearest cluster that still carries meaningful fuel. Falling
    # back to the absolute largest keeps the card useful when the near side is
    # thin.
    max_long = max(prof_long) if prof_long else 0.0
    max_short = max(prof_short) if prof_short else 0.0
    below: Optional[Dict[str, Any]] = None
    above: Optional[Dict[str, Any]] = None

    for i in range(len(rows) - 1, -1, -1):
        if rows[i] < price and prof_long[i] > 0 and prof_long[i] >= max_long * 0.25:
            below = {"price": rows[i], "notional": prof_long[i]}
            break
    if below is None:
        for i in range(len(rows) - 1, -1, -1):
            if rows[i] < price and prof_long[i] > 0:
                if below is None or prof_long[i] > below["notional"]:
                    below = {"price": rows[i], "notional": prof_long[i]}

    for i in range(len(rows)):
        if rows[i] > price and prof_short[i] > 0 and prof_short[i] >= max_short * 0.25:
            above = {"price": rows[i], "notional": prof_short[i]}
            break
    if above is None:
        for i in range(len(rows)):
            if rows[i] > price and prof_short[i] > 0:
                if above is None or prof_short[i] > above["notional"]:
                    above = {"price": rows[i], "notional": prof_short[i]}

    for cluster in (below, above):
        if cluster:
            cluster["distance_pct"] = (cluster["price"] / price - 1) * 100
            cluster["notional"] = round(cluster["notional"])
            cluster["price"] = round(cluster["price"], 4)
            cluster["distance_pct"] = round(cluster["distance_pct"], 2)

    near = 3.0
    near_lo = price * (1 - near / 100)
    near_hi = price * (1 + near / 100)
    fuel_long = sum(prof_long[i] for i, p in enumerate(rows) if near_lo <= p < price)
    fuel_short = sum(prof_short[i] for i, p in enumerate(rows) if price < p <= near_hi)
    heavier = "even"
    if fuel_long > fuel_short * 1.5:
        heavier = "long"
    elif fuel_short > fuel_long * 1.5:
        heavier = "short"

    now_ms = time.time() * 1000
    window_ms = WINDOWS.get(window, WINDOWS["24h"])[2] * 60_000
    start_ms = max(now_ms - window_ms, cols[0] if cols else 0)

    prints: List[Dict[str, Any]] = []
    for x in prints_all:
        try:
            if x.get("symbol") != symbol:
                continue
            t = int(x.get("t") or 0)
            p = _f(x.get("price"))
            n = _f(x.get("notional"))
            if t < start_ms or p < lo or p > hi or n <= 0:
                continue
            prints.append({
                "t": t,
                "p": round(p, 4),
                "n": round(n),
                "side": "long" if x.get("side") == "SELL" else "short",
                "venue": x.get("venue") or "binance",
            })
        except Exception:
            continue
    prints.sort(key=lambda x: x["t"])
    if len(prints) > MAX_PRINTS:
        prints = prints[-MAX_PRINTS:]

    lo24 = now_ms - 86_400_000
    rows24 = [x for x in prints_all if x.get("symbol") == symbol and int(x.get("t") or 0) >= lo24]
    totals_24h = {
        "long_usd": round(sum(_f(x.get("notional")) for x in rows24 if x.get("side") == "SELL")),
        "short_usd": round(sum(_f(x.get("notional")) for x in rows24 if x.get("side") == "BUY")),
        "count": len(rows24),
    }

    max_cell = 0.0
    for r in range(ROWS):
        lr = long_m[r]
        sr = short_m[r]
        for c in range(len(frames)):
            v = lr[c] + sr[c]
            if v > max_cell:
                max_cell = v

    last = frames[-1]
    return {
        "as_of": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        "source": f"{source}-oi+binance-forceOrder+okx",
        "model": (
            "Estimated from hourly open interest, the long/short account ratio and a "
            "5x–100x leverage distribution. The colour field is a model; orange prints "
            "are recorded forced orders, not exchange liquidation orders."
        ),
        "symbol": symbol,
        "window": window,
        "zoom_pct": zoom,
        "price": round(price, 4),
        "oi_usd": round(last["oi_usd"]),
        "long_share": round(last["long_share"] * 100, 1),
        "frames": len(frames),
        "rows": [round(r, 4) for r in rows],
        "cols": cols,
        "long": [[round(v) for v in row] for row in long_m],
        "short": [[round(v) for v in row] for row in short_m],
        "max": round(max_cell),
        "profile": [
            {"p": round(rows[i], 4), "l": round(prof_long[i]), "s": round(prof_short[i])}
            for i in range(ROWS)
        ],
        "clusters": {"below": below, "above": above},
        "fuel": {
            "within_pct": near,
            "long_usd": round(fuel_long),
            "short_usd": round(fuel_short),
            "heavier": heavier,
        },
        "totals_24h": totals_24h,
        "prints": prints,
    }


async def build_liqmap(
    symbol: str,
    window: str = "24h",
    zoom_pct: float = 14,
    prints_all: Optional[Iterable[Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    """Build (or return a cached) LiqMap payload for one symbol."""
    sym = (symbol or "BTCUSDT").upper()
    if not sym.endswith("USDT"):
        sym = f"{sym}USDT"
    win = window if window in WINDOWS else "24h"
    zoom = 6 if _f(zoom_pct, 14) <= 8 else 14
    key = f"{sym}:{win}:{zoom}"
    now = time.time()
    cached = _CACHE.get(key)
    if cached and now - cached[0] < _CACHE_TTL:
        return cached[1]

    period, limit, _ = WINDOWS[win]
    async with httpx.AsyncClient(timeout=25.0, headers={"User-Agent": "QuantDesk/1.0"}) as client:
        frames, price, source = await _load_frames(client, sym, period, limit)

    payload = _build_payload(
        frames=frames,
        price=price,
        source=source,
        prints_all=prints_all or [],
        symbol=sym,
        window=win,
        zoom_pct=zoom,
    )
    if len(_CACHE) > 120:
        _CACHE.clear()
    _CACHE[key] = (now, payload)
    return payload
