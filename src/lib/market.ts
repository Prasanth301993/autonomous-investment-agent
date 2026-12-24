export type CryptoCandidate = {
  id: string; symbol: string; name: string; priceUsd: number; change24h: number;
  marketCap: number; volume24h: number; priceAed: number; score: number; sourceUrl: string;
};

export async function getUsdAedRate(): Promise<number> {
  const url = process.env.USD_AED_API_URL || "https://open.er-api.com/v6/latest/USD";
  const response = await fetch(url, { next: { revalidate: 3600 } });
  if (!response.ok) throw new Error(`USD/AED exchange-rate API error: ${response.status}`);
  const data = await response.json();
  const rate = Number(data?.rates?.AED);
  if (!Number.isFinite(rate) || rate <= 0) throw new Error("USD/AED exchange-rate API returned an invalid rate.");
  return rate;
}

export async function scanCrypto(): Promise<CryptoCandidate[]> {
  const baseUrl = (process.env.BINANCE_API_BASE_URL || "https://api.binance.com").replace(/\/$/, "");
  const endpoint = `${baseUrl}/api/v3/ticker/24hr`;
  const headers: Record<string, string> = { accept: "application/json" };
  if (process.env.BINANCE_API_KEY) headers["X-MBX-APIKEY"] = process.env.BINANCE_API_KEY;
  let response: Response;
  let usdAedRate: number;
  try {
    [response, usdAedRate] = await Promise.all([
      fetch(endpoint, { headers, next: { revalidate: 600 } }),
      getUsdAedRate()
    ]);
  } catch (error: unknown) {
    console.error("[Binance] Request failed", {
      endpoint,
      error: error instanceof Error ? error.message : String(error)
    });
    throw new Error("Binance request failed.");
  }

  if (!response.ok) {
    const responseBody = (await response.text()).slice(0, 500);
    console.error("[Binance] API returned an error", {
      endpoint,
      status: response.status,
      statusText: response.statusText,
      responseBody
    });
    throw new Error(`Binance API error: ${response.status}`);
  }

  let rows: unknown;
  try {
    rows = await response.json();
  } catch (error: unknown) {
    console.error("[Binance] Invalid JSON response", {
      endpoint,
      error: error instanceof Error ? error.message : String(error)
    });
    throw new Error("Binance returned invalid JSON.");
  }
  if (!Array.isArray(rows)) {
    console.error("[Binance] Unexpected response shape", { endpoint, responseType: typeof rows });
    throw new Error("Binance returned an invalid market response.");
  }

  return rows
    .filter((row: any) => typeof row?.symbol === "string" && row.symbol.endsWith("USDT"))
    .map((row: any) => {
      const symbol = String(row.symbol).replace(/USDT$/, "");
      const change = Number(row.priceChangePercent || 0);
      const volume = Number(row.quoteVolume || 0);
      const liquidityScore = volume > 0 ? Math.min(25, Math.log10(volume + 1) * 2.5) : 0;
      const score = Math.max(0, Math.min(100, Math.round(
        50 + liquidityScore + Math.max(-15, Math.min(15, change)) * 1.2
      )));
      return {
        id: String(row.symbol),
        symbol,
        name: symbol,
        priceUsd: Number(row.lastPrice || 0),
        priceAed: Number(row.lastPrice || 0) * usdAedRate,
        change24h: change,
        marketCap: 0,
        volume24h: volume,
        score,
        sourceUrl: baseUrl.includes("testnet.binance.vision")
          ? "https://testnet.binance.vision/"
          : `https://www.binance.com/en/trade/${symbol}_USDT`
      };
    })
    .sort((a: CryptoCandidate, b: CryptoCandidate) => b.volume24h - a.volume24h)
    .slice(0, 30);
}
export async function getSecIssuers() {
  const response = await fetch("https://www.sec.gov/files/company_tickers.json", {
    headers: { "User-Agent": "PersonalResearchAgent contact@example.com" }, next: { revalidate: 86400 }
  });
  if (!response.ok) throw new Error(`SEC EDGAR error: ${response.status}`);
  const data = await response.json();
  return Object.values(data).slice(0, 50).map((x: any) => ({
    cik: String(x.cik_str).padStart(10, "0"), ticker: String(x.ticker), name: String(x.title),
    url: `https://www.sec.gov/edgar/browse/?CIK=${x.cik_str}`
  }));
}