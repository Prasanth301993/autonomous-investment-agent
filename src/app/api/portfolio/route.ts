import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { validatePaperOrder } from "@/lib/risk";
const schema = z.object({
  symbol: z.string().min(1).max(20).transform(v => v.toUpperCase()),
  name: z.string().min(1).max(100), assetType: z.enum(["STOCK","CRYPTO"]),
  side: z.enum(["BUY","SELL"]), quantity: z.number().positive().max(1e12),
  price: z.number().positive().max(1e12), fees: z.number().min(0).max(1e8).default(0),
  notes: z.string().max(500).optional()
});
export async function GET() {
  try {
    const user = await requireUser();
    const trades = await db.trade.findMany({ where: { userId: user.id }, include: { asset: true }, orderBy: { executedAt: "asc" } });
    return NextResponse.json({ trades });
  } catch { return NextResponse.json({ error: "Unauthorized." }, { status: 401 }); }
}
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const input = schema.parse(await req.json());
    const asset = await db.asset.upsert({
      where: { symbol_assetType: { symbol: input.symbol, assetType: input.assetType } },
      create: { symbol: input.symbol, name: input.name, assetType: input.assetType },
      update: { name: input.name }
    });
    const prior = await db.trade.findMany({ where: { userId: user.id, assetId: asset.id, mode: "PAPER" }, orderBy: { executedAt: "asc" } });
    let held = 0, cash = 1000;
    for (const t of prior) {
      const amount = Number(t.quantity) * Number(t.price) + Number(t.fees);
      if (t.side === "BUY") { held += Number(t.quantity); cash -= amount; }
      else { held -= Number(t.quantity); cash += Number(t.quantity) * Number(t.price) - Number(t.fees); }
    }
    // Cash ledger is intentionally an initial single-asset demonstration ledger; multi-asset cash accounting is a next-stage task.
    const all = await db.trade.findMany({ where: { userId: user.id, mode: "PAPER" }, orderBy: { executedAt: "asc" } });
    cash = 1000;
    for (const t of all) {
      const amount = Number(t.quantity) * Number(t.price);
      cash += t.side === "SELL" ? amount - Number(t.fees) : -(amount + Number(t.fees));
    }
    validatePaperOrder({ side: input.side, quantity: input.quantity, price: input.price, fees: input.fees, availableCash: Math.max(0,cash), heldQuantity: Math.max(0,held), portfolioValue: 1000 });
    const trade = await db.trade.create({ data: {
      userId: user.id, assetId: asset.id, side: input.side, quantity: input.quantity,
      price: input.price, fees: input.fees, mode: "PAPER", status: "FILLED", notes: input.notes
    }, include: { asset: true } });
    return NextResponse.json({ trade }, { status: 201 });
  } catch (e: any) { return NextResponse.json({ error: e.message || "Invalid order." }, { status: e.message === "UNAUTHORIZED" ? 401 : 400 }); }
}