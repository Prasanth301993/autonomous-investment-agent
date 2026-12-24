import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { analyse } from "@/lib/research";
const schema = z.object({ id: z.string(), symbol: z.string(), name: z.string(), priceUsd: z.number(), priceAed: z.number(), change24h: z.number(), marketCap: z.number(), volume24h: z.number(), score: z.number().int(), sourceUrl: z.string().url() });
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const c = schema.parse(await req.json());
    const report = await analyse(c);
    const asset = await db.asset.upsert({
      where: { symbol_assetType: { symbol: c.symbol, assetType: "CRYPTO" } },
      create: { symbol: c.symbol, name: c.name, assetType: "CRYPTO", externalId: c.id },
      update: { name: c.name, externalId: c.id }
    });
    const saved = await db.researchReport.create({ data: {
      userId: user.id, assetId: asset.id, title: `${c.name} (${c.symbol})`,
      score: report.score, thesis: report.thesis, bullCase: report.bullCase,
      baseCase: report.baseCase, bearCase: report.bearCase, risks: report.risks,
      sources: [{ label: "Binance", url: c.sourceUrl }]
    }});
    return NextResponse.json({ report: saved });
  } catch (e: any) {
    console.error("[Research API] Report creation failed", {
      error: e instanceof Error ? e.message : String(e),
      stack: e instanceof Error ? e.stack : undefined
    });
    return NextResponse.json({ error: e.message || "Research failed." }, { status: e.message === "UNAUTHORIZED" ? 401 : 400 });
  }
}