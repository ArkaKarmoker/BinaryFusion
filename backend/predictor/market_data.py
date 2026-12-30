"""Multi-source market data provider (Binance Public REST + Yahoo Finance) with Redis caching."""

import logging
from datetime import UTC, datetime

import httpx
import pandas as pd
import yfinance as yf

from config.cache_utils import safe_cache_get, safe_cache_set

logger = logging.getLogger(__name__)

VALID_TIMEFRAMES = {"5m", "15m", "1h"}

TIMEFRAME_TTL = {
    "5m": 45,
    "15m": 90,
    "1h": 180,
}

YFINANCE_PERIOD = {
    "5m": "5d",
    "15m": "15d",
    "1h": "3mo",
}

# Equities trade ~6.5h/day vs 24h for Forex/Commodities, so use wider windows for 500+ candles
YFINANCE_STOCK_PERIOD = {
    "5m": "1mo",
    "15m": "1mo",
    "1h": "6mo",
}

OHLCV_MAX_BARS = 600

CURATED_SYMBOLS = [
    {"symbol": "EURUSD=X", "name": "EUR / USD", "asset_class": "FOREX", "binance": None},
    {"symbol": "GBPUSD=X", "name": "GBP / USD", "asset_class": "FOREX", "binance": None},
    {"symbol": "USDJPY=X", "name": "USD / JPY", "asset_class": "FOREX", "binance": None},
    {"symbol": "AUDUSD=X", "name": "AUD / USD", "asset_class": "FOREX", "binance": None},
    {"symbol": "USDCAD=X", "name": "USD / CAD", "asset_class": "FOREX", "binance": None},
    {"symbol": "USDCHF=X", "name": "USD / CHF", "asset_class": "FOREX", "binance": None},
    {"symbol": "NZDUSD=X", "name": "NZD / USD", "asset_class": "FOREX", "binance": None},
    {"symbol": "EURJPY=X", "name": "EUR / JPY", "asset_class": "FOREX", "binance": None},
    {"symbol": "GBPJPY=X", "name": "GBP / JPY", "asset_class": "FOREX", "binance": None},
    {"symbol": "GC=F", "name": "Gold Futures (XAU/USD)", "asset_class": "COMMODITY", "binance": None},
    {"symbol": "CL=F", "name": "Crude Oil Futures (WTI)", "asset_class": "COMMODITY", "binance": None},
    {"symbol": "BTC-USD", "name": "Bitcoin / USD", "asset_class": "CRYPTO", "binance": "BTCUSDT"},
    {"symbol": "ETH-USD", "name": "Ethereum / USD", "asset_class": "CRYPTO", "binance": "ETHUSDT"},
    {"symbol": "SOL-USD", "name": "Solana / USD", "asset_class": "CRYPTO", "binance": "SOLUSDT"},
    {"symbol": "BNB-USD", "name": "BNB / USD", "asset_class": "CRYPTO", "binance": "BNBUSDT"},
    {"symbol": "XRP-USD", "name": "Ripple / USD", "asset_class": "CRYPTO", "binance": "XRPUSDT"},
    {"symbol": "ADA-USD", "name": "Cardano / USD", "asset_class": "CRYPTO", "binance": "ADAUSDT"},
    {"symbol": "DOGE-USD", "name": "Dogecoin / USD", "asset_class": "CRYPTO", "binance": "DOGEUSDT"},
    {"symbol": "AVAX-USD", "name": "Avalanche / USD", "asset_class": "CRYPTO", "binance": "AVAXUSDT"},
    {"symbol": "^GSPC", "name": "S&P 500 Index", "asset_class": "INDEX", "binance": None},
    {"symbol": "^DJI", "name": "Dow Jones Industrial Average", "asset_class": "INDEX", "binance": None},
    {"symbol": "^IXIC", "name": "NASDAQ Composite", "asset_class": "INDEX", "binance": None},
    {"symbol": "^FTSE", "name": "FTSE 100 UK Index", "asset_class": "INDEX", "binance": None},
    {"symbol": "AAPL", "name": "Apple Inc.", "asset_class": "STOCK", "binance": None},
    {"symbol": "NVDA", "name": "NVIDIA Corp.", "asset_class": "STOCK", "binance": None},
    {"symbol": "TSLA", "name": "Tesla Inc.", "asset_class": "STOCK", "binance": None},
    {"symbol": "MSFT", "name": "Microsoft Corp.", "asset_class": "STOCK", "binance": None},
    {"symbol": "AMZN", "name": "Amazon.com Inc.", "asset_class": "STOCK", "binance": None},
]

BINANCE_MAP = {item["symbol"]: item["binance"] for item in CURATED_SYMBOLS if item["binance"]}


def detect_asset_class(symbol: str) -> str:
    s = symbol.upper().strip()
    for item in CURATED_SYMBOLS:
        if item["symbol"] == s:
            return item["asset_class"]
    if s.endswith("-USD") or s.endswith("USDT"):
        return "CRYPTO"
    if s.endswith("=X"):
        return "FOREX"
    if s.endswith("=F"):
        return "COMMODITY"
    if s.startswith("^"):
        return "INDEX"
    return "STOCK"


def resolve_binance_pair(symbol: str) -> str | None:
    s = symbol.upper().strip()
    if s in BINANCE_MAP:
        return BINANCE_MAP[s]
    if s.endswith("USDT") and len(s) >= 6:
        return s
    if s.endswith("-USD") and len(s) >= 6:
        base = s.replace("-USD", "")
        if base.isalpha():
            return f"{base}USDT"
    return None


def _fetch_binance_ohlcv(
    binance_symbol: str, timeframe: str, limit: int = OHLCV_MAX_BARS
) -> pd.DataFrame | None:
    endpoints = (
        "https://data-api.binance.vision/api/v3/klines",
        "https://api.binance.com/api/v3/klines",
    )
    raw = None
    for url in endpoints:
        try:
            with httpx.Client(timeout=8.0) as client:
                resp = client.get(
                    url,
                    params={"symbol": binance_symbol, "interval": timeframe, "limit": limit},
                )
                if resp.status_code == 200:
                    payload = resp.json()
                    if isinstance(payload, list) and len(payload) >= 80:
                        raw = payload
                        break
        except Exception as exc:
            logger.debug("Binance endpoint %s failed for %s: %s", url, binance_symbol, exc)

    if not raw:
        return None

    rows = [
        {
            "time": int(k[0]) // 1000,
            "open": float(k[1]),
            "high": float(k[2]),
            "low": float(k[3]),
            "close": float(k[4]),
            "volume": float(k[5]),
        }
        for k in raw
    ]
    df = pd.DataFrame(rows)
    df["dt"] = pd.to_datetime(df["time"], unit="s", utc=True)
    df = df.set_index("dt").sort_index()
    return df


def _fetch_yfinance_ohlcv(symbol: str, timeframe: str) -> pd.DataFrame | None:
    asset_class = detect_asset_class(symbol)
    period_map = YFINANCE_STOCK_PERIOD if asset_class in {"STOCK", "INDEX"} else YFINANCE_PERIOD
    period = period_map.get(timeframe, "5d")
    try:
        df = yf.download(
            tickers=symbol,
            interval=timeframe,
            period=period,
            auto_adjust=False,
            progress=False,
            threads=False,
        )
        if df is None or df.empty:
            return None

        # Handle MultiIndex columns introduced in newer yfinance releases
        if isinstance(df.columns, pd.MultiIndex):
            df.columns = [col[0] for col in df.columns]

        df = df[["Open", "High", "Low", "Close", "Volume"]].copy()
        df.columns = ["open", "high", "low", "close", "volume"]
        df = df.dropna(subset=["open", "high", "low", "close"])
        df.index = pd.to_datetime(df.index, utc=True)
        df = df.sort_index()
        df = df[~df.index.duplicated(keep="last")]
        df["time"] = (df.index.astype("int64") // 10**9).astype(int)
        if len(df) < 80:
            return None
        return df.tail(OHLCV_MAX_BARS)
    except Exception as exc:
        logger.warning("yfinance fetch failed for %s (%s): %s", symbol, timeframe, exc)
        return None


def fetch_market_ohlcv(symbol: str, timeframe: str = "5m") -> tuple[pd.DataFrame, str]:
    """Fetch OHLCV candles from Redis cache -> Binance (Crypto) -> Yahoo Finance."""
    norm_symbol = symbol.upper().strip()
    tf = timeframe if timeframe in VALID_TIMEFRAMES else "5m"
    cache_key = f"ohlcv:v2:{norm_symbol}:{tf}"

    cached = safe_cache_get(cache_key)
    if cached and cached.get("rows"):
        df = pd.DataFrame(cached["rows"])
        df["dt"] = pd.to_datetime(df["time"], unit="s", utc=True)
        df = df.set_index("dt").sort_index()
        return df, cached.get("source", "cache")

    df = None
    source = "yahoo"

    binance_pair = resolve_binance_pair(norm_symbol)
    if binance_pair:
        df = _fetch_binance_ohlcv(binance_pair, tf)
        if df is not None:
            source = "binance"

    if df is None:
        df = _fetch_yfinance_ohlcv(norm_symbol, tf)
        source = "yahoo"

    if df is None or len(df) < 80:
        raise ValueError(
            f"Insufficient market data available for '{norm_symbol}' on {tf} timeframe. "
            "Check the ticker symbol or try an active crypto/forex pair."
        )

    rows = df[["time", "open", "high", "low", "close", "volume"]].to_dict(orient="records")
    safe_cache_set(
        cache_key,
        {"source": source, "rows": rows, "cached_at": datetime.now(UTC).isoformat()},
        timeout=TIMEFRAME_TTL.get(tf, 60),
    )
    return df, source


def search_symbols(query: str) -> list[dict]:
    """Autocomplete symbols combining curated popular assets + cached yahooquery lookup."""
    q = query.strip()
    if not q:
        return [
            {"symbol": item["symbol"], "name": item["name"], "asset_class": item["asset_class"]}
            for item in CURATED_SYMBOLS
        ]

    q_upper = q.upper()
    cache_key = f"symsearch:{q_upper[:32]}"
    cached = safe_cache_get(cache_key)
    if cached is not None:
        return cached

    results: list[dict] = []
    seen: set[str] = set()

    # 1. Local instant matches from curated popular trading pairs
    for item in CURATED_SYMBOLS:
        if q_upper in item["symbol"] or q_upper in item["name"].upper():
            results.append(
                {"symbol": item["symbol"], "name": item["name"], "asset_class": item["asset_class"]}
            )
            seen.add(item["symbol"])

    # 2. Live yahooquery autocomplete for global equities, ETFs, forex, crypto
    if len(results) < 10:
        try:
            from yahooquery import search as yq_search

            raw = yq_search(q)
            for quote in (raw or {}).get("quotes", []):
                sym = quote.get("symbol")
                if not sym or sym in seen:
                    continue
                results.append(
                    {
                        "symbol": sym,
                        "name": quote.get("shortname") or quote.get("longname") or sym,
                        "asset_class": detect_asset_class(sym),
                    }
                )
                seen.add(sym)
                if len(results) >= 12:
                    break
        except Exception as exc:
            logger.debug("yahooquery symbol search fallback for '%s': %s", q, exc)

    safe_cache_set(cache_key, results[:12], timeout=300)
    return results[:12]
