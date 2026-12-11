"""BookMap — historical spot order-book heatmap.

Every five minutes the public spot books of the major venues are read, each
level is binned by its distance from that venue's mid in 0.1% steps, and the
buckets are summed in USD. The result is a time x price heatmap plus the
largest resting walls and a per-venue depth table.

Snapshots are recorded from the moment the collector starts; public exchanges
do not expose historical order books, so there is no backfill.
"""

from __future__ import annotations

import asyncio
import json
import logging
import os
import sqlite3
import threading
import time
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

import httpx

logger = logging.getLogger("bookmap")

BUCKET_PCT = 0.1
RANGE_PCT = 20.0
BINS = int(round(RANGE_PCT * 2 / BUCKET_PCT))  # 400 buckets, -20% .. +20%
INTERVAL = 300
MAX_HOURS = 24
MIN_USD = 1000
DEFAULT_SYMBOLS = ["BTCUSDT", "ETHUSDT", "SOLUSDT", "XRPUSDT", "DOGEUSDT", "BNBUSDT"]

VENUES: List[Tuple[str, str]] = [
    ("binance", "Binance"),
    ("coinbase", "Coinbase"),
    ("kraken", "Kraken"),
    ("bybit", "Bybit"),
    ("okx", "OKX"),
    ("bitget", "Bitget"),
    ("gate", "Gate"),
    ("mexc", "MEXC"),
]

_KRAKEN_BASE = {"BTC": "XBT", "DOGE": "XDG"}

BOOKMAP_STARTED_AT: Optional[float] = None


def _base(symbol: str) -> str:
    return symbol[:-4] if symbol.endswith("USDT") else symbol


def _venue_symbol(venue: str, symbol: str) -> str:
    base = _base(symbol)
    if venue == "coinbase":
        return f"{base}-USD"
    if venue == "kraken":
        return f"{_KRAKEN_BASE.get(base, base)}USD"
    if venue == "okx":
        return f"{base}-USDT"
    if venue == "gate":
        return f"{base}_USDT"
    return f"{base}USDT"


async def _json(client: httpx.AsyncClient, url: str, params: Dict[str, Any]) -> Any:
    r = await client.get(url, params=params)
    r.raise_for_status()
    return r.json()


async def _fetch_venue(client: httpx.AsyncClient, venue: str, symbol: str) -> Tuple[Any, Any]:
    pair = _venue_symbol(venue, symbol)
    if venue == "binance":
        d = await _json(client, "https://api.binance.com/api/v3/depth", {"symbol": pair, "limit": 5000})
        return d.get("bids") or [], d.get("asks") or []
    if venue == "coinbase":
        d = await _json(client, f"https://api.exchange.coinbase.com/products/{pair}/book", {"level": 2})
        return d.get("bids") or [], d.get("asks") or []
    if venue == "kraken":
        d = await _json(client, "https://api.kraken.com/0/public/Depth", {"pair": pair, "count": 500})
        result = d.get("result") or {}
        book = next(iter(result.values()), {}) if result else {}
        return book.get("bids") or [], book.get("asks") or []
    if venue == "bybit":
        d = await _json(client, "https://api.bybit.com/v5/market/orderbook", {"category": "spot", "symbol": pair, "limit": 200})
        r = d.get("result") or {}
        return r.get("b") or [], r.get("a") or []
    if venue == "okx":
        d = await _json(client, "https://www.okx.com/api/v5/market/books", {"instId": pair, "sz": 400})
        data = d.get("data") or []
        book = data[0] if data else {}
        return book.get("bids") or [], book.get("asks") or []
    if venue == "bitget":
        d = await _json(client, "https://api.bitget.com/api/v2/spot/market/orderbook", {"symbol": pair, "type": "step0", "limit": 150})
        data = d.get("data") or {}
        return data.get("bids") or [], data.get("asks") or []
    if venue == "gate":
        d = await _json(client, "https://api.gateio.ws/api/v4/spot/order_book", {"currency_pair": pair, "limit": 100})
        return d.get("bids") or [], d.get("asks") or []
    if venue == "mexc":
        d = await _json(client, "https://api.mexc.com/api/v3/depth", {"symbol": pair, "limit": 5000})
        return d.get("bids") or [], d.get("asks") or []
    raise ValueError(f"unknown venue {venue}")


def _levels(rows: Any) -> List[Tuple[float, float]]:
    out: List[Tuple[float, float]] = []
    for row in rows or []:
        try:
            p = float(row[0])
            q = float(row[1])
            if p > 0 and q > 0:
                out.append((p, q))
        except (TypeError, ValueError, IndexError):
            continue
        if len(out) >= 5000:
            break
    return out


def _bucket(price: float, mid: float) -> Optional[int]:
    if mid <= 0 or price <= 0:
        return None
    dist = (price / mid - 1) * 100
    if dist < -RANGE_PCT or dist > RANGE_PCT:
        return None
    idx = int((dist + RANGE_PCT) / BUCKET_PCT)
    return min(BINS - 1, max(0, idx))


def _venue_snapshot(venue: str, label: str, bids_raw: Any, asks_raw: Any) -> Dict[str, Any]:
    bids = _levels(bids_raw)
    asks = _levels(asks_raw)
    if not bids or not asks:
        raise ValueError("empty book")
    best_bid = max(p for p, _ in bids)
    best_ask = min(p for p, _ in asks)
    if best_bid <= 0 or best_ask <= 0 or best_ask <= best_bid:
        raise ValueError("invalid book")
    mid = (best_bid + best_ask) / 2
    bid_bins = [0.0] * BINS
    ask_bins = [0.0] * BINS
    for p, q in bids:
        i = _bucket(p, mid)
        if i is not None:
            bid_bins[i] += p * q
    for p, q in asks:
        i = _bucket(p, mid)
        if i is not None:
            ask_bins[i] += p * q
    center = BINS // 2
    return {
        "id": venue,
        "label": label,
        "mid": mid,
        "bids_2pct": sum(bid_bins[max(0, center - 20):center]),
        "asks_2pct": sum(ask_bins[center:center + 20]),
        "reach_bid_pct": max(-RANGE_PCT, (min(p for p, _ in bids) / mid - 1) * 100),
        "reach_ask_pct": min(RANGE_PCT, (max(p for p, _ in asks) / mid - 1) * 100),
        "levels": len(bids) + len(asks),
        "ok": True,
        "bid_bins": bid_bins,
        "ask_bins": ask_bins,
    }


def _walls(bid_bins: List[float], ask_bins: List[float], mid: float, venues: List[Dict[str, Any]], top: int = 5) -> List[Dict[str, Any]]:
    out: List[Dict[str, Any]] = []
    for side, bins, key in (("bid", bid_bins, "bid_bins"), ("ask", ask_bins, "ask_bins")):
        for idx in sorted(range(BINS), key=lambda i: bins[i], reverse=True)[:top]:
            usd = bins[idx]
            if usd <= 0:
                continue
            price = mid * (1 + (idx * BUCKET_PCT - RANGE_PCT) / 100)
            contrib = [
                {"id": v["id"], "usd": round(v[key][idx])}
                for v in venues if v[key][idx] > 0
            ]
            contrib.sort(key=lambda x: x["usd"], reverse=True)
            out.append({
                "side": side,
                "price": round(price, 4),
                "distance_pct": round((price / mid - 1) * 100, 2),
                "usd": round(usd),
                "venues": contrib,
            })
    return out


async def collect_symbol(symbol: str) -> Dict[str, Any]:
    """Read every venue once and return one aggregated snapshot."""
    global BOOKMAP_STARTED_AT
    sym = (symbol or "BTCUSDT").upper()
    async with httpx.AsyncClient(timeout=20.0, headers={"User-Agent": "QuantDesk/1.0"}) as client:
        results = await asyncio.gather(
            *[_fetch_venue(client, vid, sym) for vid, _ in VENUES],
            return_exceptions=True,
        )

    venue_rows: List[Dict[str, Any]] = []
    ok_venues: List[Dict[str, Any]] = []
    bid_bins = [0.0] * BINS
    ask_bins = [0.0] * BINS

    for (vid, label), result in zip(VENUES, results):
        if isinstance(result, Exception):
            venue_rows.append({"id": vid, "label": label, "ok": False, "error": type(result).__name__})
            continue
        try:
            snap = _venue_snapshot(vid, label, result[0], result[1])
        except Exception as e:
            venue_rows.append({"id": vid, "label": label, "ok": False, "error": str(e)[:80]})
            continue
        ok_venues.append(snap)
        for i, value in enumerate(snap["bid_bins"]):
            bid_bins[i] += value
        for i, value in enumerate(snap["ask_bins"]):
            ask_bins[i] += value
        venue_rows.append({k: snap[k] for k in ("id", "label", "mid", "bids_2pct", "asks_2pct", "reach_bid_pct", "reach_ask_pct", "levels", "ok")})

    if not ok_venues:
        raise RuntimeError("no venue books available")

    mids = sorted(v["mid"] for v in ok_venues)
    mid = mids[len(mids) // 2]
    if BOOKMAP_STARTED_AT is None:
        BOOKMAP_STARTED_AT = time.time()
    return {
        "t": int(time.time() // INTERVAL * INTERVAL * 1000),
        "symbol": sym,
        "mid": round(mid, 4),
        "bid": [round(v) for v in bid_bins],
        "ask": [round(v) for v in ask_bins],
        "venues": venue_rows,
        "walls": _walls(bid_bins, ask_bins, mid, ok_venues),
    }


# ── Persistence ────────────────────────────────────────────────────────────
_DB_LOCK = threading.Lock()
_DB: Optional[sqlite3.Connection] = None
_DB_FAILED = False
_MEM_LOCK = threading.Lock()
_MEM: Dict[str, List[Dict[str, Any]]] = {}


def _db_path() -> str:
    return os.getenv("BOOKMAP_DB", os.path.join("data", "bookmap.sqlite"))


def _db() -> Optional[sqlite3.Connection]:
    global _DB, _DB_FAILED
    if _DB_FAILED:
        return None
    if _DB is not None:
        return _DB
    try:
        path = _db_path()
        parent = os.path.dirname(path)
        if parent:
            os.makedirs(parent, exist_ok=True)
        conn = sqlite3.connect(path, check_same_thread=False)
        conn.execute("PRAGMA journal_mode=WAL")
        conn.execute(
            """CREATE TABLE IF NOT EXISTS book_snapshots (
                symbol TEXT NOT NULL,
                t INTEGER NOT NULL,
                mid REAL NOT NULL,
                bid TEXT NOT NULL,
                ask TEXT NOT NULL,
                venues TEXT NOT NULL,
                walls TEXT NOT NULL,
                PRIMARY KEY (symbol, t)
            )"""
        )
        conn.commit()
        _DB = conn
        logger.info(f"bookmap db ready: {path}")
        return conn
    except Exception as e:
        logger.warning(f"bookmap db unavailable: {e}")
        _DB_FAILED = True
        return None


def _save_sync(snap: Dict[str, Any]) -> None:
    conn = _db()
    if conn is not None:
        with _DB_LOCK:
            conn.execute(
                "INSERT OR REPLACE INTO book_snapshots (symbol, t, mid, bid, ask, venues, walls) VALUES (?, ?, ?, ?, ?, ?, ?)",
                (
                    snap["symbol"],
                    snap["t"],
                    snap["mid"],
                    json.dumps(snap["bid"], separators=(",", ":")),
                    json.dumps(snap["ask"], separators=(",", ":")),
                    json.dumps(snap["venues"], separators=(",", ":")),
                    json.dumps(snap["walls"], separators=(",", ":")),
                ),
            )
            cutoff = int((time.time() - 48 * 3600) * 1000)
            conn.execute("DELETE FROM book_snapshots WHERE t < ?", (cutoff,))
            conn.commit()
        return
    with _MEM_LOCK:
        rows = _MEM.setdefault(snap["symbol"], [])
        rows.append(snap)
        cutoff = int((time.time() - 48 * 3600) * 1000)
        _MEM[snap["symbol"]] = [r for r in rows if r["t"] >= cutoff]


def _load_sync(symbol: str, since_ms: int) -> List[Dict[str, Any]]:
    conn = _db()
    if conn is not None:
        with _DB_LOCK:
            rows = conn.execute(
                "SELECT t, mid, bid, ask, venues, walls FROM book_snapshots WHERE symbol = ? AND t >= ? ORDER BY t",
                (symbol, since_ms),
            ).fetchall()
        return [
            {
                "symbol": symbol,
                "t": r[0],
                "mid": r[1],
                "bid": json.loads(r[2]),
                "ask": json.loads(r[3]),
                "venues": json.loads(r[4]),
                "walls": json.loads(r[5]),
            }
            for r in rows
        ]
    with _MEM_LOCK:
        return [r for r in _MEM.get(symbol, []) if r["t"] >= since_ms]


async def store_symbol(symbol: str) -> Dict[str, Any]:
    snap = await collect_symbol(symbol)
    await asyncio.to_thread(_save_sync, snap)
    return snap


def _iso(ts: Optional[float]) -> Optional[str]:
    if not ts:
        return None
    return datetime.fromtimestamp(ts, timezone.utc).isoformat().replace("+00:00", "Z")


async def load_bookmap(symbol: str = "BTCUSDT", hours: int = 6) -> Dict[str, Any]:
    sym = (symbol or "BTCUSDT").upper()
    hrs = max(1, min(int(hours or 6), MAX_HOURS))
    since = int((time.time() - hrs * 3600) * 1000)
    rows = await asyncio.to_thread(_load_sync, sym, since)

    if not rows:
        try:
            snap = await store_symbol(sym)
            rows = [snap]
        except Exception as e:
            return {
                "as_of": _iso(time.time()),
                "symbol": sym,
                "range_pct": RANGE_PCT,
                "bucket_pct": BUCKET_PCT,
                "bins": BINS,
                "frames": [],
                "venues": [],
                "walls": [],
                "source": "spot books",
                "collecting_since": _iso(BOOKMAP_STARTED_AT),
                "error": f"BookMap collector unavailable: {type(e).__name__}",
            }

    frames = []
    for r in rows:
        bid = r["bid"]
        ask = r["ask"]
        frames.append({
            "t": r["t"],
            "mid": r["mid"],
            "bid": [[i, v] for i, v in enumerate(bid) if v >= MIN_USD],
            "ask": [[i, v] for i, v in enumerate(ask) if v >= MIN_USD],
        })

    latest = rows[-1]
    center = BINS // 2
    bids_2 = sum(latest["bid"][max(0, center - 20):center])
    asks_2 = sum(latest["ask"][center:center + 20])
    total = bids_2 + asks_2
    imbalance = (bids_2 - asks_2) / total * 100 if total > 0 else 0.0

    return {
        "as_of": _iso(time.time()),
        "symbol": sym,
        "range_pct": RANGE_PCT,
        "bucket_pct": BUCKET_PCT,
        "bins": BINS,
        "frames": frames,
        "latest": {
            "mid": latest["mid"],
            "bids_2pct": round(bids_2),
            "asks_2pct": round(asks_2),
            "imbalance": round(imbalance, 2),
            "bids_total": round(sum(latest["bid"])),
            "asks_total": round(sum(latest["ask"])),
        },
        "venues": latest["venues"],
        "walls": latest["walls"],
        "source": "binance+coinbase+kraken+bybit+okx+bitget+gate+mexc spot",
        "collecting_since": _iso(BOOKMAP_STARTED_AT),
        "error": None,
    }


async def bookmap_worker() -> None:
    """Record a snapshot for the core symbols every five minutes."""
    await asyncio.sleep(5)
    while True:
        for sym in DEFAULT_SYMBOLS:
            try:
                await store_symbol(sym)
            except Exception as e:
                logger.warning(f"bookmap {sym} failed: {type(e).__name__}: {e}")
        now = time.time()
        await asyncio.sleep(max(10, INTERVAL - (now % INTERVAL)))
