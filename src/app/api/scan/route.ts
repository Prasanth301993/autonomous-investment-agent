import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { scanCrypto, getSecIssuers } from "@/lib/market";
import { db } from "@/lib/db";
export async function GET() {
  try {
    await requireUser();
    const [crypto, issuers] = await Promise.all([scanCrypto(), getSecIssuers()]);
    const run = await db.scanRun.create({ data: { source: "Binance + SEC EDGAR", status: "SUCCESS", candidates: crypto.length, summary: `Crypto candidates ${crypto.length}; SEC directory sample ${issuers.length}.` } });
    return NextResponse.json({ crypto, issuers: issuers.slice(0, 20), run });
  } catch (e: any) {
    console.error("[Scan API] Market scan failed", {
      error: e instanceof Error ? e.message : String(e),
      stack: e instanceof Error ? e.stack : undefined
    });
    return NextResponse.json({ error: e.message || "Scan failed." }, { status: e.message === "UNAUTHORIZED" ? 401 : 502 });
  }
}