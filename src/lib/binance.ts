import { createHmac } from "node:crypto";

export type BinanceTradingEnvironment = "testnet" | "production";

export function getBinanceTradingEnvironment(): BinanceTradingEnvironment {
  return process.env.BINANCE_TRADING_ENV === "production" ? "production" : "testnet";
}

export function getBinanceTradingBaseUrl(): string {
  const environment = getBinanceTradingEnvironment();
  if (environment === "production") return "https://api.binance.com";
  return (process.env.BINANCE_TESTNET_API_BASE_URL || "https://testnet.binance.vision").replace(/\/$/, "");
}

export function getBinanceTradingMode(): "paper" | "live" {
  return process.env.TRADING_MODE === "live" && process.env.LIVE_TRADING_ENABLED === "true"
    ? "live"
    : "paper";
}

export function assertLiveTradingEnabled() {
  const mode = getBinanceTradingMode();
  if (mode !== "live") throw new Error("Trading mode is paper.");
  if (!process.env.BINANCE_API_KEY || !process.env.BINANCE_API_SECRET) {
    throw new Error("Binance API key and secret are required for live trading.");
  }
  if (getBinanceTradingEnvironment() === "production" && process.env.LIVE_TRADING_PRODUCTION_CONFIRMATION !== "I_UNDERSTAND_REAL_TRADES") {
    throw new Error("Production live trading requires explicit confirmation.");
  }
}

function signedQuery(params: Record<string, string | number>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) query.set(key, String(value));
  query.set("timestamp", String(Date.now()));
  query.set("recvWindow", "5000");
  const secret = process.env.BINANCE_API_SECRET;
  if (!secret) throw new Error("BINANCE_API_SECRET is not configured.");
  const signature = createHmac("sha256", secret).update(query.toString()).digest("hex");
  query.set("signature", signature);
  return query.toString();
}

export async function binanceSignedRequest(path: string, params: Record<string, string | number>, method = "GET") {
  assertLiveTradingEnabled();
  const baseUrl = getBinanceTradingBaseUrl();
  const response = await fetch(`${baseUrl}${path}?${signedQuery(params)}`, {
    method,
    headers: {
      "X-MBX-APIKEY": process.env.BINANCE_API_KEY || "",
      accept: "application/json"
    }
  });
  const text = await response.text();
  let data: any;
  try { data = text ? JSON.parse(text) : {}; } catch { data = { raw: text.slice(0, 500) }; }
  if (!response.ok) {
    console.error("[Binance Live] Signed request failed", {
      environment: getBinanceTradingEnvironment(),
      path,
      status: response.status,
      response: data
    });
    throw new Error(data.msg || `Binance live API error: ${response.status}`);
  }
  return data;
}

export async function getBinanceTickerPrice(symbol: string): Promise<number> {
  const baseUrl = getBinanceTradingBaseUrl();
  const response = await fetch(`${baseUrl}/api/v3/ticker/price?symbol=${encodeURIComponent(symbol)}`, {
    headers: { accept: "application/json" },
    next: { revalidate: 0 }
  });
  if (!response.ok) throw new Error(`Binance ticker error: ${response.status}`);
  const data = await response.json();
  const price = Number(data.price);
  if (!Number.isFinite(price) || price <= 0) throw new Error("Binance returned an invalid ticker price.");
  return price;
}

export async function getBinanceSymbolRules(symbol: string) {
  const baseUrl = getBinanceTradingBaseUrl();
  const response = await fetch(`${baseUrl}/api/v3/exchangeInfo?symbol=${encodeURIComponent(symbol)}`, {
    headers: { accept: "application/json" },
    next: { revalidate: 3600 }
  });
  if (!response.ok) throw new Error(`Binance symbol rules error: ${response.status}`);
  const data = await response.json();
  const market = data.symbols?.find((item: any) => item.symbol === symbol && item.status === "TRADING");
  if (!market) throw new Error("This Binance symbol is unavailable for trading.");
  const lotFilter = market.filters?.find((filter: any) => filter.filterType === "LOT_SIZE");
  const minNotionalFilter = market.filters?.find((filter: any) =>
    filter.filterType === "NOTIONAL" || filter.filterType === "MIN_NOTIONAL"
  );
  return {
    stepSize: lotFilter ? Number(lotFilter.stepSize) : 0,
    minQty: lotFilter ? Number(lotFilter.minQty) : 0,
    minNotional: minNotionalFilter ? Number(minNotionalFilter.minNotional || minNotionalFilter.minNotional || 0) : 0
  };
}

export function floorToStep(quantity: number, stepSize: number): number {
  if (!stepSize || stepSize <= 0) return quantity;
  const places = Math.max(0, -Math.floor(Math.log10(stepSize)));
  const floored = Math.floor((quantity + Number.EPSILON) / stepSize) * stepSize;
  return Number(floored.toFixed(places));
}

export function toBinanceSpotSymbol(symbol: string): string {
  const normalized = symbol.trim().toUpperCase();
  if (normalized.endsWith("USDT")) return normalized;
  const quote = (process.env.BINANCE_QUOTE_ASSET || "USDT").toUpperCase();
  return `${normalized}${quote}`;
}
