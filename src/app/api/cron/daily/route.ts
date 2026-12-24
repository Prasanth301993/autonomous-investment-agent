import { NextResponse } from "next/server";
import { scanCrypto } from "@/lib/market";
import { db } from "@/lib/db";
import { sendNotificationEmail } from "@/lib/email";
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  try {
    const candidates = await scanCrypto();
    await db.scanRun.create({ data: { source: "Scheduled Binance scan", status: "SUCCESS", candidates: candidates.length, summary: "Market scan completed; no orders are placed by this cron." } });
    const emailSent = await sendNotificationEmail({
      subject: "Autonomous Investment Agent - Daily market scan",
      text: `The daily Binance market scan completed successfully with ${candidates.length} USDT candidates. No orders were placed.`,
      html: `<p>The daily Binance market scan completed successfully with <b>${candidates.length}</b> USDT candidates.</p><p>No orders were placed.</p>`
    });
    return NextResponse.json({ ok: true, candidates: candidates.length, emailSent });
  } catch (e: any) {
    console.error("[Cron API] Daily market scan failed", {
      error: e instanceof Error ? e.message : String(e),
      stack: e instanceof Error ? e.stack : undefined
    });
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}