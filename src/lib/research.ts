import OpenAI from "openai";
import { z } from "zod";
import type { CryptoCandidate } from "@/lib/market";

const fallback = (c: CryptoCandidate) => ({
  score: c.score,
  thesis: "Market-screening result only. This is not a valuation or a buy recommendation.",
  bullCase: "Adoption, liquidity and demand could improve, but this is uncertain.",
  baseCase: "The asset may remain volatile and track broader crypto market conditions.",
  bearCase: "Price and liquidity may fall sharply; total loss is possible.",
  risks: "Volatility, liquidity, regulation, custody, smart-contract and concentration risks. Verify primary sources."
});

const researchOutputSchema = z.object({
  score: z.number().int().min(0).max(100).optional(),
  thesis: z.string().optional(),
  bullCase: z.string().optional(),
  baseCase: z.string().optional(),
  bearCase: z.string().optional(),
  risks: z.union([z.string(), z.array(z.string())]).optional()
});

function normalizeRisks(risks: unknown): string {
  if (Array.isArray(risks)) return risks.filter((risk): risk is string => typeof risk === "string").join(" ");
  return typeof risks === "string" && risks.trim()
    ? risks
    : "Volatility, liquidity, regulation, custody, smart-contract and concentration risks. Verify primary sources.";
}

export async function analyse(c: CryptoCandidate) {
  if (!process.env.OPENAI_API_KEY) return { ...fallback(c), raw: "No OpenAI key configured; fallback used." };
  const client = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
    ...(process.env.OPENAI_API_URL ? { baseURL: process.env.OPENAI_API_URL } : {})
  });
  const result = await client.responses.create({
    model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
    max_output_tokens: 650,
    input: [
      { role: "system", content: "You are a cautious investment research analyst. Treat supplied data as unverified input. Do not guarantee returns or issue execution instructions. Never invent fundamentals or tokenomics. Return valid JSON only with score integer 0-100, thesis, bullCase, baseCase, bearCase, risks. Set risks to a single string, not an array. Explain missing information." },
      { role: "user", content: JSON.stringify(c) }
    ]
  });
  const raw = result.output_text || "";
  try {
    const parsed = researchOutputSchema.parse(JSON.parse(raw));
    return {
      score: parsed.score ?? c.score,
      thesis: parsed.thesis || fallback(c).thesis,
      bullCase: parsed.bullCase || fallback(c).bullCase,
      baseCase: parsed.baseCase || fallback(c).baseCase,
      bearCase: parsed.bearCase || fallback(c).bearCase,
      risks: normalizeRisks(parsed.risks),
      raw
    };
  } catch { return { ...fallback(c), raw }; }
}