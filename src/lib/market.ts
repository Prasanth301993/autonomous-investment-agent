export type CryptoCandidate = {
  id: string; symbol: string; name: string; priceUsd: number; change24h: number;
  marketCap: number; volume24h: number; score: number; sourceUrl: string;
};
export async function scanCrypto(): Promise<CryptoCandidate[]> {
  const baseUrl = (process.env.BINANCE_API_BASE_URL || "https://api.binance.com").replace(/\/$/, "");
  const headers: Record<string, string> = { accept: "application/json" };
  if (process.env.BINANCE_API_KEY) headers["X-MBX-APIKEY"] = process.env.BINANCE_API_KEY;
  const response = await fetch(`${baseUrl}/api/v3/ticker/24hr`, {
    headers,
    next: { revalidate: 600 }
  });
  if (!response.ok) throw new Error(`Binance API error: ${response.status}`);

  const rows = await response.json();
  if (!Array.isArray(rows)) throw new Error("Binance returned an invalid market response.");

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
        change24h: change,
        marketCap: 0,
        volume24h: volume,
        score,
        sourceUrl: `https://www.binance.com/en/trade/${symbol}_USDT`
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