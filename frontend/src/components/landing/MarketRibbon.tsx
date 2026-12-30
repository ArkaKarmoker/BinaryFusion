"use client";

const MARKETS = [
  { symbol: "EUR/USD", type: "FOREX" },
  { symbol: "GBP/USD", type: "FOREX" },
  { symbol: "USD/JPY", type: "FOREX" },
  { symbol: "EUR/JPY", type: "FOREX" },
  { symbol: "AAPL", type: "STOCK" },
  { symbol: "NVDA", type: "STOCK" },
  { symbol: "TSLA", type: "STOCK" },
  { symbol: "BTC/USD", type: "CRYPTO" },
  { symbol: "ETH/USD", type: "CRYPTO" },
  { symbol: "SOL/USD", type: "CRYPTO" },
  { symbol: "XAU/USD", type: "COMMODITY" },
  { symbol: "WTI OIL", type: "COMMODITY" },
];

export function MarketRibbon() {
  const doubled = [...MARKETS, ...MARKETS];

  return (
    <div
      aria-label="Supported global markets"
      className="relative border-b border-border bg-surface/50 overflow-hidden py-3 select-none"
    >
      {/* Subtle left/right edge fade */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-16 sm:w-28 bg-gradient-to-r from-background to-transparent z-10"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 w-16 sm:w-28 bg-gradient-to-l from-background to-transparent z-10"
      />

      <div className="bf-animate-marquee flex items-center gap-3 w-max">
        {doubled.map((item, idx) => (
          <div
            key={`${item.symbol}-${idx}`}
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-background/80 px-3 py-1.5 font-mono text-[11px]"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500/80" />
            <span className="font-bold text-foreground">{item.symbol}</span>
            <span className="text-[10px] text-muted-foreground">{item.type}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
