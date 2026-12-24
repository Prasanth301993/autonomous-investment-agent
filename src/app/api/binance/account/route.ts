import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { binanceSignedRequest, getBinanceTradingEnvironment, getBinanceTradingMode } from "@/lib/binance";

export async function GET() {
  try {
    await requireUser();
    if (getBinanceTradingMode() !== "live") {
      return NextResponse.json({
        mode: "paper",
        environment: getBinanceTradingEnvironment(),
        balances: []
      });
    }
    const account = await binanceSignedRequest("/api/v3/account", {});
    const balances = (account.balances || [])
      .map((balance: any) => ({
        asset: balance.asset,
        free: balance.free,
        locked: balance.locked
      }))
      .filter((balance: any) => Number(balance.free) > 0 || Number(balance.locked) > 0);
    return NextResponse.json({
      mode: "live",
      environment: getBinanceTradingEnvironment(),
      balances
    });
  } catch (error: any) {
    console.error("[Binance Account] Request failed", {
      error: error instanceof Error ? error.message : String(error)
    });
    return NextResponse.json(
      { error: error.message || "Unable to retrieve Binance account." },
      { status: error.message === "UNAUTHORIZED" ? 401 : 502 }
    );
  }
}
