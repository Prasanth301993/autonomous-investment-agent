import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
export async function GET() {
  try { const user = await requireUser(); const reports = await db.researchReport.findMany({ where: { userId: user.id }, include: { asset: true }, orderBy: { createdAt: "desc" }, take: 30 }); return NextResponse.json({ reports }); }
  catch { return NextResponse.json({ error: "Unauthorized." }, { status: 401 }); }
}