export type OrderRequest = { side: "BUY"|"SELL"; quantity: number; price: number; fees: number; availableCash: number; heldQuantity: number; portfolioValue: number };
export function validatePaperOrder(o: OrderRequest) {
  for (const n of [o.quantity,o.price,o.fees,o.availableCash,o.heldQuantity,o.portfolioValue]) {
    if (!Number.isFinite(n) || n < 0) throw new Error("Invalid numeric order field.");
  }
  if (o.quantity <= 0 || o.price <= 0) throw new Error("Quantity and price must be positive.");
  const notional = o.quantity * o.price + o.fees;
  if (!Number.isFinite(notional)) throw new Error("Order value overflow.");
  if (o.side === "BUY") {
    if (notional > o.availableCash + 1e-8) throw new Error("Insufficient available cash. Borrowing and negative balances are prohibited.");
    if (notional > Math.max(1, o.portfolioValue) * 0.20) throw new Error("Single order exceeds the configured 20% position cap.");
  } else if (o.quantity > o.heldQuantity + 1e-10) {
    throw new Error("Cannot sell more than the existing long position. Short selling is prohibited.");
  }
  return { notional };
}