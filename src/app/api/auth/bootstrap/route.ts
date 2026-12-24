import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/db";
import { createSession } from "@/lib/auth";
const schema = z.object({ email: z.string().email(), password: z.string().min(16).max(200) });
export async function POST(req: Request) {
  try {
    if (await db.user.count() > 0) return NextResponse.json({ error: "Initial setup is already complete." }, { status: 403 });
    const configuredEmail = process.env.INITIAL_ADMIN_EMAIL?.toLowerCase();
    const configuredPassword = process.env.INITIAL_ADMIN_PASSWORD;
    if (!configuredEmail || !configuredPassword) return NextResponse.json({ error: "Configure initial admin credentials in server environment." }, { status: 503 });
    const input = schema.parse(await req.json());
    if (input.email.toLowerCase() !== configuredEmail || input.password !== configuredPassword) return NextResponse.json({ error: "Does not match configured initial admin." }, { status: 401 });
    const user = await db.user.create({ data: { email: configuredEmail, passwordHash: await bcrypt.hash(input.password, 12) } });
    await createSession(user.id);
    return NextResponse.json({ ok: true });
  } catch (e: any) { return NextResponse.json({ error: e.message || "Invalid request." }, { status: 400 }); }
}