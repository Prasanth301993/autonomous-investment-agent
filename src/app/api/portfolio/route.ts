import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { validatePaperOrder } from "@/lib/risk";
import { assertLiveTradingEnabled, binanceSignedRequest, floorToStep, getBinanceSymbolRules, getBinanceTickerPrice, getBinanceTradingMode, toBinanceSpotSymbol } from "@/lib/binance";
import { getUsdAedRate } from "@/lib/market";
import { randomUUID } from "node:crypto";
const schema = z.object({
  symbol: z.string().min(1).max(20).transform(v => v.toUpperCase()),
  name: z.string().min(1).max(100), assetType: z.enum(["STOCK","CRYPTO"]),
  side: z.enum(["BUY","SELL"]), quantity: z.number().positive().max(1e12),
  price: z.number().positive().max(1e12), fees: z.number().min(0).max(1e8).default(0),
  notes: z.string().max(500).optional(),
  confirmed: z.boolean().optional(),
  idempotencyKey: z.string().length(36).optional()
});
export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const orderRef = new URL(req.url).searchParams.get("orderRef");
    if (orderRef) {
      const trade = await db.trade.findFirst({
        where: { userId: user.id, orderRef },
        include: { asset: true }
      });
      if (trade) {
        if (getBinanceTradingMode() === "live" && trade.status === "PENDING") {
          try {
            const liveOrder = await binanceSignedRequest("/api/v3/order", {
              symbol: toBinanceSpotSymbol(trade.asset.symbol),
              origClientOrderId: orderRef
            });
            await db.trade.update({
              where: { id: trade.id },
              data: {
                status: String(liveOrder.status || trade.status),
                quantity: Number(liveOrder.executedQty || trade.quantity)
              }
            });
          } catch (error) {
            console.error("[Binance Reconcile] Order status check failed", {
              orderRef,
              error: error instanceof Error ? error.message : String(error)
            });
          }
        }
        const refreshed = await db.trade.findUnique({ where: { id: trade.id }, include: { asset: true } });
        return NextResponse.json({ trade: refreshed });
      }
    }
    const trades = await db.trade.findMany({ where: { userId: user.id }, include: { asset: true }, orderBy: { executedAt: "asc" } });
    return NextResponse.json({ trades });
  } catch { return NextResponse.json({ error: "Unauthorized." }, { status: 401 }); }
}
export async function POST(req: Request) {
  try {
    const tradingMode = getBinanceTradingMode();
    const user = await requireUser();
    const input = schema.parse(await req.json());
    if (input.assetType !== "CRYPTO") throw new Error("Live and paper trading currently support crypto assets only.");

    if (tradingMode === "live") {
      assertLiveTradingEnabled();
      if (input.confirmed !== true) throw new Error("Live trading requires explicit confirmation.");
      const symbol = toBinanceSpotSymbol(input.symbol);
      const maxNotional = Number(process.env.LIVE_TRADING_MAX_NOTIONAL_USDT || "75");
      if (!Number.isFinite(maxNotional) || maxNotional <= 0) throw new Error("LIVE_TRADING_MAX_NOTIONAL_USDT is invalid.");
      const clientOrderId = input.idempotencyKey
        ? `copilot_${input.idempotencyKey.replaceAll("-", "").slice(0, 28)}`
        : `copilot_${randomUUID().replaceAll("-", "").slice(0, 28)}`;

      const existing = await db.trade.findUnique({
        where: { orderRef: clientOrderId },
        include: { asset: true }
      });
      if (existing) return NextResponse.json({ trade: existing, idempotent: true, environment: process.env.BINANCE_TRADING_ENV || "testnet" });

      const rules = await getBinanceSymbolRules(symbol);
      const livePrice = await getBinanceTickerPrice(symbol);
      const usdAedRate = await getUsdAedRate();
      const quantity = floorToStep(input.quantity, rules.stepSize);
      if (quantity < rules.minQty) throw new Error(`Minimum Binance quantity is ${rules.minQty}.`);
      const estimatedNotionalUsdt = quantity * livePrice;
      if (estimatedNotionalUsdt > maxNotional) throw new Error("Live order exceeds the configured maximum notional.");
      if (rules.minNotional > 0 && estimatedNotionalUsdt < rules.minNotional) {
        throw new Error(`Minimum Binance notional is ${rules.minNotional} USDT.`);
      }

      const account = await binanceSignedRequest("/api/v3/account", {});
      const baseAsset = symbol.replace(/USDT$/, "");
      if (input.side === "BUY") {
        const usdt = (account.balances || []).find((balance: any) => balance.asset === "USDT");
        if (!usdt || Number(usdt.free) < estimatedNotionalUsdt) throw new Error("Insufficient USDT balance in Binance.");
      } else {
        const base = (account.balances || []).find((balance: any) => balance.asset === baseAsset);
        if (!base || Number(base.free) < quantity) throw new Error(`Insufficient ${baseAsset} balance in Binance.`);
      }

      const asset = await db.asset.upsert({
        where: { symbol_assetType: { symbol: input.symbol, assetType: "CRYPTO" } },
        create: { symbol: input.symbol, name: input.name, assetType: "CRYPTO", externalId: symbol },
        update: { name: input.name, externalId: symbol }
      });
      const pendingTrade = await db.trade.create({
        data: {
          userId: user.id,
          assetId: asset.id,
          side: input.side,
          quantity,
          price: livePrice * usdAedRate,
          fees: input.fees,
          mode: "LIVE",
          status: "PENDING",
          orderRef: clientOrderId,
          notes: input.notes
        },
        include: { asset: true }
      });

      let liveOrder: any;
      try {
        liveOrder = await binanceSignedRequest("/api/v3/order", {
          symbol,
          side: input.side,
          type: "MARKET",
          quantity,
          newClientOrderId: clientOrderId
        }, "POST");
      } catch (error) {
        await db.trade.update({
          where: { id: pendingTrade.id },
          data: { status: "REJECTED" }
        });
        throw error;
      }
      const executedQuantity = Number(liveOrder.executedQty || quantity);
      const cummulativeQuoteQuantity = Number(liveOrder.cummulativeQuoteQty || 0);
      const executedPrice = executedQuantity > 0
        ? (cummulativeQuoteQuantity / executedQuantity) * usdAedRate
        : input.price;
      const trade = await db.trade.update({
        where: { id: pendingTrade.id },
        data: {
          quantity: executedQuantity,
          price: executedPrice,
          status: liveOrder.status || "FILLED",
          orderRef: clientOrderId
        },
        include: { asset: true }
      });
      return NextResponse.json({ trade, binanceOrder: liveOrder, environment: process.env.BINANCE_TRADING_ENV || "testnet" }, { status: 201 });
    }

    const initialCapital = Number(process.env.PAPER_INITIAL_CAPITAL_AED || "75");
    if (!Number.isFinite(initialCapital) || initialCapital <= 0) throw new Error("PAPER_INITIAL_CAPITAL_AED is invalid.");
    const asset = await db.asset.upsert({
      where: { symbol_assetType: { symbol: input.symbol, assetType: input.assetType } },
      create: { symbol: input.symbol, name: input.name, assetType: input.assetType },
      update: { name: input.name }
    });
    const prior = await db.trade.findMany({ where: { userId: user.id, assetId: asset.id, mode: "PAPER" }, orderBy: { executedAt: "asc" } });
    let held = 0, cash = initialCapital;
    for (const t of prior) {
      const amount = Number(t.quantity) * Number(t.price) + Number(t.fees);
      if (t.side === "BUY") { held += Number(t.quantity); cash -= amount; }
      else { held -= Number(t.quantity); cash += Number(t.quantity) * Number(t.price) - Number(t.fees); }
    }
    // Cash ledger is intentionally an initial single-asset demonstration ledger; multi-asset cash accounting is a next-stage task.
    const all = await db.trade.findMany({ where: { userId: user.id, mode: "PAPER" }, orderBy: { executedAt: "asc" } });
    cash = initialCapital;
    for (const t of all) {
      const amount = Number(t.quantity) * Number(t.price);
      cash += t.side === "SELL" ? amount - Number(t.fees) : -(amount + Number(t.fees));
    }
    validatePaperOrder({ side: input.side, quantity: input.quantity, price: input.price, fees: input.fees, availableCash: Math.max(0,cash), heldQuantity: Math.max(0,held), portfolioValue: initialCapital });
    const trade = await db.trade.create({ data: {
      userId: user.id, assetId: asset.id, side: input.side, quantity: input.quantity,
      price: input.price, fees: input.fees, mode: "PAPER", status: "FILLED", notes: input.notes
    }, include: { asset: true } });
    return NextResponse.json({ trade }, { status: 201 });
  } catch (e: any) { return NextResponse.json({ error: e.message || "Invalid order." }, { status: e.message === "UNAUTHORIZED" ? 401 : 400 }); }
}