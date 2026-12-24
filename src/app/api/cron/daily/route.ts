import { NextResponse } from "next/server";
import { scanCrypto } from "@/lib/market";
import { db } from "@/lib/db";
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  try {
    const candidates = await scanCrypto();
    await db.scanRun.create({ data: { source: "Scheduled CoinGecko scan", status: "SUCCESS", candidates: candidates.length, summary: "Market scan completed; no orders are placed by this cron." } });
    return NextResponse.json({ ok: true, candidates: candidates.length });
  } catch (e: any) { return NextResponse.json({ error: e.message }, { status: 502 }); }
}