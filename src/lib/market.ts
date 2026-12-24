export type CryptoCandidate = {
  id: string; symbol: string; name: string; priceUsd: number; change24h: number;
  marketCap: number; volume24h: number; score: number; sourceUrl: string;
};
export async function scanCrypto(): Promise<CryptoCandidate[]> {
  const headers: Record<string,string> = { accept: "application/json" };
  if (process.env.COINGECKO_API_KEY) headers["x-cg-demo-api-key"] = process.env.COINGECKO_API_KEY;
  const url = "https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=volume_desc&per_page=30&page=1&sparkline=false&price_change_percentage=24h";
  const response = await fetch(url, { headers, next: { revalidate: 600 } });
  if (!response.ok) throw new Error(`CoinGecko API error: ${response.status}`);
  const rows = await response.json();
  return rows.map((c: any) => {
    const change = Number(c.price_change_percentage_24h || 0);
    const cap = Number(c.market_cap || 0), volume = Number(c.total_volume || 0);
    const liquidityRatio = cap > 0 ? Math.min(1, volume / cap) : 0;
    const score = Math.max(0, Math.min(100, Math.round(35 + liquidityRatio * 20 + Math.max(-15, Math.min(15, change)) * 1.2)));
    return { id: String(c.id), symbol: String(c.symbol).toUpperCase(), name: String(c.name),
      priceUsd: Number(c.current_price || 0), change24h: change, marketCap: cap, volume24h: volume,
      score, sourceUrl: `https://www.coingecko.com/en/coins/${c.id}` };
  });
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