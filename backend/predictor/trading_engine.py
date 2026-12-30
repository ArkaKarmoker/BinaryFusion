"""Vectorized 8-Indicator Trading Signal Engine + Interactive Chart Series + Optional Gemini Reasoning."""

import logging
from decimal import Decimal

import httpx
import numpy as np
import pandas as pd
from django.conf import settings

from config.cache_utils import safe_cache_get, safe_cache_set
from predictor.market_data import detect_asset_class, fetch_market_ohlcv

logger = logging.getLogger(__name__)

# Indicator Parameters
RSI_PERIOD = 14
RSI_OVERBOUGHT = 70.0
RSI_OVERSOLD = 30.0
MACD_FAST = 12
MACD_SLOW = 26
MACD_SIGNAL = 9
BB_PERIOD = 20
BB_STD = 2.0
ADX_PERIOD = 14
STOCH_K = 14
STOCH_D = 3
STOCH_SMOOTH = 3
EMA_FAST = 10
EMA_SLOW = 20
ATR_PERIOD = 14
ATR_SL_MULTIPLIER = 1.5
ATR_TP_MULTIPLIER = 2.0


def calculate_rsi(close: pd.Series, period: int = RSI_PERIOD) -> pd.Series:
    delta = close.diff()
    gain = delta.clip(lower=0.0)
    loss = (-delta).clip(lower=0.0)
    avg_gain = gain.ewm(alpha=1 / period, min_periods=period, adjust=False).mean()
    avg_loss = loss.ewm(alpha=1 / period, min_periods=period, adjust=False).mean()
    rs = avg_gain / avg_loss.replace(0, np.nan)
    rsi = 100.0 - (100.0 / (1.0 + rs))
    return rsi.fillna(50.0)


def calculate_macd(close: pd.Series):
    ema_fast = close.ewm(span=MACD_FAST, adjust=False).mean()
    ema_slow = close.ewm(span=MACD_SLOW, adjust=False).mean()
    macd = ema_fast - ema_slow
    signal = macd.ewm(span=MACD_SIGNAL, adjust=False).mean()
    hist = macd - signal
    return macd, signal, hist


def calculate_bollinger_bands(close: pd.Series):
    mid = close.rolling(window=BB_PERIOD).mean()
    std = close.rolling(window=BB_PERIOD).std()
    upper = mid + std * BB_STD
    lower = mid - std * BB_STD
    return upper, mid, lower


def calculate_adx_vectorized(df: pd.DataFrame, period: int = ADX_PERIOD):
    """Vectorized Wilder ADX (+DI, -DI, ADX) — replaces legacy O(N) Python loop."""
    high = df["high"]
    low = df["low"]
    close = df["close"]

    prev_close = close.shift(1)
    tr = pd.concat(
        [
            high - low,
            (high - prev_close).abs(),
            (low - prev_close).abs(),
        ],
        axis=1,
    ).max(axis=1)

    up_move = high.diff()
    down_move = -low.diff()

    plus_dm = pd.Series(
        np.where((up_move > down_move) & (up_move > 0), up_move, 0.0),
        index=df.index,
    )
    minus_dm = pd.Series(
        np.where((down_move > up_move) & (down_move > 0), down_move, 0.0),
        index=df.index,
    )

    atr_smooth = tr.ewm(alpha=1 / period, min_periods=period, adjust=False).mean()
    plus_di = 100.0 * (plus_dm.ewm(alpha=1 / period, min_periods=period, adjust=False).mean() / atr_smooth.replace(0, np.nan))
    minus_di = 100.0 * (minus_dm.ewm(alpha=1 / period, min_periods=period, adjust=False).mean() / atr_smooth.replace(0, np.nan))

    di_sum = (plus_di + minus_di).replace(0, np.nan)
    dx = 100.0 * ((plus_di - minus_di).abs() / di_sum)
    adx = dx.ewm(alpha=1 / period, min_periods=period, adjust=False).mean()
    return adx.fillna(0.0), plus_di.fillna(0.0), minus_di.fillna(0.0)


def calculate_stochastic(df: pd.DataFrame):
    low_min = df["low"].rolling(window=STOCH_K).min()
    high_max = df["high"].rolling(window=STOCH_K).max()
    denom = (high_max - low_min).replace(0, np.nan)
    raw_k = 100.0 * (df["close"] - low_min) / denom
    k = raw_k.rolling(window=STOCH_SMOOTH).mean()
    d = k.rolling(window=STOCH_D).mean()
    return k.fillna(50.0), d.fillna(50.0)


def calculate_atr(df: pd.DataFrame, period: int = ATR_PERIOD) -> pd.Series:
    prev_close = df["close"].shift(1)
    tr = pd.concat(
        [
            df["high"] - df["low"],
            (df["high"] - prev_close).abs(),
            (df["low"] - prev_close).abs(),
        ],
        axis=1,
    ).max(axis=1)
    return tr.ewm(alpha=1 / period, min_periods=period, adjust=False).mean()


def calculate_ichimoku(df: pd.DataFrame):
    tenkan = (df["high"].rolling(9).max() + df["low"].rolling(9).min()) / 2.0
    kijun = (df["high"].rolling(26).max() + df["low"].rolling(26).min()) / 2.0
    senkou_a = ((tenkan + kijun) / 2.0).shift(26)
    senkou_b = ((df["high"].rolling(52).max() + df["low"].rolling(52).min()) / 2.0).shift(26)
    return tenkan, kijun, senkou_a, senkou_b


def build_chart_payload(df: pd.DataFrame, limit: int = 500) -> dict:
    """Return structured OHLCV + EMA 10/20 + RSI (14) series formatted for TradingView Lightweight Charts."""
    sub = df.tail(limit).copy()
    ema_fast = df["close"].ewm(span=EMA_FAST, adjust=False).mean().tail(limit)
    ema_slow = df["close"].ewm(span=EMA_SLOW, adjust=False).mean().tail(limit)
    rsi_vals = calculate_rsi(df["close"], RSI_PERIOD).tail(limit)

    candles = [
        {
            "time": int(row["time"]),
            "open": round(float(row["open"]), 6),
            "high": round(float(row["high"]), 6),
            "low": round(float(row["low"]), 6),
            "close": round(float(row["close"]), 6),
            "volume": round(float(row["volume"]), 2),
        }
        for _, row in sub.iterrows()
    ]

    ema_fast_series = [
        {"time": int(t), "value": round(float(v), 6)}
        for t, v in zip(sub["time"], ema_fast, strict=False)
        if not pd.isna(v)
    ]
    ema_slow_series = [
        {"time": int(t), "value": round(float(v), 6)}
        for t, v in zip(sub["time"], ema_slow, strict=False)
        if not pd.isna(v)
    ]
    rsi_series = [
        {"time": int(t), "value": round(float(v), 2)}
        for t, v in zip(sub["time"], rsi_vals, strict=False)
        if not pd.isna(v)
    ]

    first_open = float(sub["open"].iloc[0])
    last_close = float(sub["close"].iloc[-1])
    change_pct = ((last_close - first_open) / first_open * 100.0) if first_open else 0.0

    return {
        "candles": candles,
        "ema_fast": ema_fast_series,
        "ema_slow": ema_slow_series,
        "rsi": rsi_series,
        "last_price": round(last_close, 6),
        "change_percent": round(change_pct, 2),
        "period_high": round(float(sub["high"].max()), 6),
        "period_low": round(float(sub["low"].min()), 6),
    }


def _generate_ai_reasoning(
    symbol: str,
    timeframe: str,
    direction: str,
    confidence: int,
    consensus: dict,
    indicators: list[dict],
    entry: float,
    sl: float | None,
    tp: float | None,
) -> str:
    """Generate concise AI trade reasoning via Gemini Free Tier (Redis-cached) with clean deterministic fallback."""
    cache_key = f"ai_reason:{symbol}:{timeframe}:{direction}:{consensus['bullish']}:{consensus['bearish']}"
    cached = safe_cache_get(cache_key)
    if cached:
        return cached

    active_drivers = [
        f"{ind['name']} ({ind['sentiment'].title()}: {ind['summary']})"
        for ind in indicators
        if ind["sentiment"] != "NEUTRAL"
    ]
    drivers_str = ", ".join(active_drivers[:4]) or "balanced multi-oscillator alignment"

    if settings.GEMINI_API_KEY and direction in ("UP", "DOWN"):
        prompt = (
            f"You are a concise quantitative market analyst. In 2 crisp sentences (max 50 words), "
            f"explain why {symbol} ({timeframe}) shows a {direction} bias ({confidence}% alignment; "
            f"{consensus['bullish']} bullish vs {consensus['bearish']} bearish across {consensus['total']} indicators). "
            f"Key drivers: {drivers_str}. Entry {entry:.5f}, SL {sl:.5f}, TP {tp:.5f}. "
            "No financial advice disclaimer, just objective technical synthesis."
        )
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{settings.GEMINI_MODEL}:generateContent?key={settings.GEMINI_API_KEY}"
        )
        try:
            with httpx.Client(timeout=6.0) as client:
                resp = client.post(
                    url,
                    json={"contents": [{"parts": [{"text": prompt}]}]},
                )
                if resp.status_code == 200:
                    candidates = resp.json().get("candidates", [])
                    if candidates:
                        text = candidates[0]["content"]["parts"][0]["text"].strip()
                        if text:
                            safe_cache_set(cache_key, text, timeout=300)
                            return text
        except Exception as exc:
            logger.debug("Gemini reasoning skipped: %s", exc)

    # Deterministic quantitative synthesis fallback (always available, zero latency)
    if direction == "UP":
        fallback = (
            f"Bullish consensus ({consensus['bullish']}/{consensus['total']} indicators) favors upward continuation on "
            f"{symbol} ({timeframe}), led by {drivers_str}. ATR-calibrated risk structure targets a "
            f"1:1.33 Risk-to-Reward profile above {entry:.4f}."
        )
    elif direction == "DOWN":
        fallback = (
            f"Bearish consensus ({consensus['bearish']}/{consensus['total']} indicators) indicates downside momentum on "
            f"{symbol} ({timeframe}), driven by {drivers_str}. Volatility-adjusted protection places "
            f"Stop-Loss at 1.5x ATR with a 2.0x ATR target."
        )
    else:
        fallback = (
            f"Market structure on {symbol} ({timeframe}) is currently balanced ({consensus['bullish']} bullish "
            f"vs {consensus['bearish']} bearish). Waiting for stronger directional confluence before entry."
        )

    safe_cache_set(cache_key, fallback, timeout=180)
    return fallback


def analyze_dataframe(df: pd.DataFrame, symbol: str, timeframe: str, source: str) -> dict:
    """Run the full 8-indicator consensus voting engine on an OHLCV DataFrame."""
    close = df["close"]
    rsi = calculate_rsi(close)
    macd, macd_sig, macd_hist = calculate_macd(close)
    bb_upper, bb_mid, bb_lower = calculate_bollinger_bands(close)
    adx, plus_di, minus_di = calculate_adx_vectorized(df)
    stoch_k, stoch_d = calculate_stochastic(df)
    ema_fast = close.ewm(span=EMA_FAST, adjust=False).mean()
    ema_slow = close.ewm(span=EMA_SLOW, adjust=False).mean()
    atr = calculate_atr(df)
    tenkan, kijun, senkou_a, senkou_b = calculate_ichimoku(df)

    price = float(close.iloc[-1])
    v_rsi = float(rsi.iloc[-1])
    v_macd = float(macd.iloc[-1])
    v_macd_sig = float(macd_sig.iloc[-1])
    v_macd_hist = float(macd_hist.iloc[-1])
    v_bb_u = float(bb_upper.iloc[-1])
    v_bb_m = float(bb_mid.iloc[-1])
    v_bb_l = float(bb_lower.iloc[-1])
    v_adx = float(adx.iloc[-1])
    v_pdi = float(plus_di.iloc[-1])
    v_mdi = float(minus_di.iloc[-1])
    v_k = float(stoch_k.iloc[-1])
    v_d = float(stoch_d.iloc[-1])
    v_ef = float(ema_fast.iloc[-1])
    v_es = float(ema_slow.iloc[-1])
    v_atr = float(atr.iloc[-1])
    v_tenkan = float(tenkan.iloc[-1])
    v_kijun = float(kijun.iloc[-1])
    v_sa = float(senkou_a.iloc[-1]) if not pd.isna(senkou_a.iloc[-1]) else v_bb_m
    v_sb = float(senkou_b.iloc[-1]) if not pd.isna(senkou_b.iloc[-1]) else v_bb_m

    indicators: list[dict] = []

    # 1. RSI
    if v_rsi < RSI_OVERSOLD:
        rsi_sent, rsi_conf = "BULLISH", min(95, max(62, int(100 - (v_rsi - RSI_OVERSOLD) * 2)))
        rsi_sum = f"Oversold at {v_rsi:.1f}"
    elif v_rsi > RSI_OVERBOUGHT:
        rsi_sent, rsi_conf = "BEARISH", min(95, max(62, int(100 - (RSI_OVERBOUGHT - v_rsi) * 2)))
        rsi_sum = f"Overbought at {v_rsi:.1f}"
    else:
        rsi_sent, rsi_conf = "NEUTRAL", 50
        rsi_sum = f"Neutral zone ({v_rsi:.1f})"
    indicators.append(
        {
            "key": "rsi",
            "name": "RSI (14)",
            "sentiment": rsi_sent,
            "confidence": rsi_conf,
            "summary": rsi_sum,
            "values": {"rsi": round(v_rsi, 2)},
        }
    )

    # 2. MACD
    if v_macd > v_macd_sig and v_macd_hist > 0:
        macd_sent = "BULLISH"
        macd_conf = min(94, max(62, int(60 + min(abs(v_macd_hist) / max(v_atr, 1e-6) * 25, 34))))
        macd_sum = "Positive histogram above signal"
    elif v_macd < v_macd_sig and v_macd_hist < 0:
        macd_sent = "BEARISH"
        macd_conf = min(94, max(62, int(60 + min(abs(v_macd_hist) / max(v_atr, 1e-6) * 25, 34))))
        macd_sum = "Negative histogram below signal"
    else:
        macd_sent, macd_conf = "NEUTRAL", 50
        macd_sum = "Converging near signal line"
    indicators.append(
        {
            "key": "macd",
            "name": "MACD (12,26,9)",
            "sentiment": macd_sent,
            "confidence": macd_conf,
            "summary": macd_sum,
            "values": {
                "macd": round(v_macd, 6),
                "signal": round(v_macd_sig, 6),
                "histogram": round(v_macd_hist, 6),
            },
        }
    )

    # 3. Bollinger Bands
    bb_width = max(v_bb_u - v_bb_l, 1e-9)
    if price > v_bb_u:
        bb_sent = "BULLISH"
        bb_conf = min(93, max(62, int(60 + ((price - v_bb_u) / bb_width) * 100)))
        bb_sum = "Upper band breakout"
    elif price < v_bb_l:
        bb_sent = "BEARISH"
        bb_conf = min(93, max(62, int(60 + ((v_bb_l - price) / bb_width) * 100)))
        bb_sum = "Lower band breakdown"
    else:
        bb_sent, bb_conf = "NEUTRAL", 50
        bb_sum = "Trading inside channel"
    indicators.append(
        {
            "key": "bollinger",
            "name": "Bollinger Bands",
            "sentiment": bb_sent,
            "confidence": bb_conf,
            "summary": bb_sum,
            "values": {
                "upper": round(v_bb_u, 5),
                "middle": round(v_bb_m, 5),
                "lower": round(v_bb_l, 5),
            },
        }
    )

    # 4. ADX
    if v_adx > 25 and abs(v_pdi - v_mdi) > 5:
        if v_pdi > v_mdi and price > v_ef:
            adx_sent = "BULLISH"
            adx_conf = min(92, max(62, int(52 + (v_adx - 25) * 1.5)))
            adx_sum = f"Strong uptrend (ADX {v_adx:.1f})"
        elif v_mdi > v_pdi and price < v_ef:
            adx_sent = "BEARISH"
            adx_conf = min(92, max(62, int(52 + (v_adx - 25) * 1.5)))
            adx_sum = f"Strong downtrend (ADX {v_adx:.1f})"
        else:
            adx_sent, adx_conf = "NEUTRAL", 50
            adx_sum = f"Mixed DI trend (ADX {v_adx:.1f})"
    else:
        adx_sent, adx_conf = "NEUTRAL", 50
        adx_sum = f"Weak trend strength ({v_adx:.1f})"
    indicators.append(
        {
            "key": "adx",
            "name": "ADX (14)",
            "sentiment": adx_sent,
            "confidence": adx_conf,
            "summary": adx_sum,
            "values": {
                "adx": round(v_adx, 2),
                "plus_di": round(v_pdi, 2),
                "minus_di": round(v_mdi, 2),
            },
        }
    )

    # 5. Stochastic Oscillator
    if v_k < 20 and v_d < 20 and v_k > v_d:
        st_sent = "BULLISH"
        st_conf = min(94, max(62, int(92 - v_k)))
        st_sum = f"Oversold bullish cross ({v_k:.1f})"
    elif v_k > 80 and v_d > 80 and v_k < v_d:
        st_sent = "BEARISH"
        st_conf = min(94, max(62, int(v_k)))
        st_sum = f"Overbought bearish cross ({v_k:.1f})"
    else:
        st_sent, st_conf = "NEUTRAL", 50
        st_sum = f"Mid-range (%K {v_k:.1f})"
    indicators.append(
        {
            "key": "stochastic",
            "name": "Stochastic (14,3)",
            "sentiment": st_sent,
            "confidence": st_conf,
            "summary": st_sum,
            "values": {"k": round(v_k, 2), "d": round(v_d, 2)},
        }
    )

    # 6. EMA Crossover (10 / 20)
    if v_ef > v_es and price > v_ef:
        ema_sent = "BULLISH"
        ema_conf = min(93, max(62, int(60 + min(abs(price - v_ef) / max(v_atr, 1e-6) * 20, 33))))
        ema_sum = "EMA 10 > EMA 20 with price support"
    elif v_es > v_ef and price < v_ef:
        ema_sent = "BEARISH"
        ema_conf = min(93, max(62, int(60 + min(abs(price - v_ef) / max(v_atr, 1e-6) * 20, 33))))
        ema_sum = "EMA 10 < EMA 20 under resistance"
    else:
        ema_sent, ema_conf = "NEUTRAL", 50
        ema_sum = "EMA ribbon consolidating"
    indicators.append(
        {
            "key": "ema",
            "name": "EMA Crossover (10/20)",
            "sentiment": ema_sent,
            "confidence": ema_conf,
            "summary": ema_sum,
            "values": {"ema_fast": round(v_ef, 5), "ema_slow": round(v_es, 5)},
        }
    )

    # 7. ATR Volatility Expansion
    atr_median = float(atr.iloc[-12:-1].median()) if len(atr) >= 12 else v_atr
    if v_atr > atr_median:
        atr_sent = "BULLISH" if v_ef >= v_es else "BEARISH"
        atr_conf = min(90, max(60, int(55 + min((v_atr / max(atr_median, 1e-9)) * 18, 35))))
        atr_sum = "Expanding volatility in trend direction"
    else:
        atr_sent, atr_conf = "NEUTRAL", 50
        atr_sum = "Compressed volatility range"
    indicators.append(
        {
            "key": "atr",
            "name": "ATR (14)",
            "sentiment": atr_sent,
            "confidence": atr_conf,
            "summary": atr_sum,
            "values": {"atr": round(v_atr, 6), "baseline": round(atr_median, 6)},
        }
    )

    # 8. Ichimoku Cloud
    cloud_top = max(v_sa, v_sb)
    cloud_bottom = min(v_sa, v_sb)
    if price > cloud_top and v_tenkan > v_kijun:
        ich_sent = "BULLISH"
        ich_conf = min(94, max(64, int(62 + min((price - cloud_top) / max(v_atr, 1e-6) * 14, 32))))
        ich_sum = "Price above Kumo with TK cross"
    elif price < cloud_bottom and v_tenkan < v_kijun:
        ich_sent = "BEARISH"
        ich_conf = min(94, max(64, int(62 + min((cloud_bottom - price) / max(v_atr, 1e-6) * 14, 32))))
        ich_sum = "Price below Kumo with bearish TK"
    else:
        ich_sent, ich_conf = "NEUTRAL", 50
        ich_sum = "Inside cloud / flat equilibrium"
    indicators.append(
        {
            "key": "ichimoku",
            "name": "Ichimoku Cloud",
            "sentiment": ich_sent,
            "confidence": ich_conf,
            "summary": ich_sum,
            "values": {
                "tenkan": round(v_tenkan, 5),
                "kijun": round(v_kijun, 5),
                "senkou_a": round(v_sa, 5),
                "senkou_b": round(v_sb, 5),
            },
        }
    )

    # Majority Voting Consensus
    bullish = [i for i in indicators if i["sentiment"] == "BULLISH"]
    bearish = [i for i in indicators if i["sentiment"] == "BEARISH"]
    neutral = [i for i in indicators if i["sentiment"] == "NEUTRAL"]
    consensus = {
        "bullish": len(bullish),
        "bearish": len(bearish),
        "neutral": len(neutral),
        "total": len(indicators),
    }

    stop_loss: float | None = None
    take_profit: float | None = None
    risk_reward: float | None = None

    if len(bullish) > len(bearish):
        direction = "UP"
        confidence = int(sum(i["confidence"] for i in bullish) / len(bullish))
        stop_loss = round(price - v_atr * ATR_SL_MULTIPLIER, 6)
        take_profit = round(price + v_atr * ATR_TP_MULTIPLIER, 6)
        risk_reward = round(ATR_TP_MULTIPLIER / ATR_SL_MULTIPLIER, 2)
    elif len(bearish) > len(bullish):
        direction = "DOWN"
        confidence = int(sum(i["confidence"] for i in bearish) / len(bearish))
        stop_loss = round(price + v_atr * ATR_SL_MULTIPLIER, 6)
        take_profit = round(price - v_atr * ATR_TP_MULTIPLIER, 6)
        risk_reward = round(ATR_TP_MULTIPLIER / ATR_SL_MULTIPLIER, 2)
    else:
        direction = "NEUTRAL"
        confidence = 50

    ai_reasoning = _generate_ai_reasoning(
        symbol=symbol,
        timeframe=timeframe,
        direction=direction,
        confidence=confidence,
        consensus=consensus,
        indicators=indicators,
        entry=price,
        sl=stop_loss,
        tp=take_profit,
    )

    return {
        "symbol": symbol,
        "asset_class": detect_asset_class(symbol),
        "timeframe": timeframe,
        "data_source": source,
        "direction": direction,
        "confidence": confidence,
        "consensus": consensus,
        "entry_price": Decimal(f"{price:.6f}"),
        "stop_loss": Decimal(f"{stop_loss:.6f}") if stop_loss is not None else None,
        "take_profit": Decimal(f"{take_profit:.6f}") if take_profit is not None else None,
        "risk_reward": Decimal(f"{risk_reward:.2f}") if risk_reward is not None else None,
        "indicators": indicators,
        "ai_reasoning": ai_reasoning,
        "chart": build_chart_payload(df),
    }


def run_signal_analysis(symbol: str, timeframe: str = "5m") -> dict:
    norm_symbol = symbol.upper().strip()
    df, source = fetch_market_ohlcv(norm_symbol, timeframe)
    return analyze_dataframe(df, norm_symbol, timeframe, source)
