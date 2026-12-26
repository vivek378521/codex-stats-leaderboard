import { ensureSchema, readBoard } from "../lib/db.js";

export const config = { runtime: "nodejs" };

const MAX_LIMIT = 100;
const DEFAULT_LIMIT = 50;

function parseClis(raw) {
  try {
    const parsed = JSON.parse(String(raw ?? "{}"));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ ok: false, error: "Use GET." });
  }

  res.setHeader("Link", '</openapi.json>; rel="service-desc", </agents>; rel="service-doc"');
  res.setHeader("Access-Control-Allow-Origin", "*");
  const rawLimit = Number.parseInt(String(req.query?.limit ?? ""), 10);
  const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), MAX_LIMIT) : DEFAULT_LIMIT;
  const rawOffset = Number.parseInt(String(req.query?.offset ?? ""), 10);
  const offset = Number.isSafeInteger(rawOffset) && rawOffset > 0 ? rawOffset : 0;

  res.setHeader("Cache-Control", "no-store");

  try {
    await ensureSchema();
    const query = String(req.query?.q ?? "").trim().slice(0, 64);
    const agent = String(req.query?.agent ?? "").trim().slice(0, 32);
    const { summary, mix, rows, thresholds } = await readBoard(limit, offset, query, agent);
    return res.status(200).json({
      ok: true,
      total: Number(summary.total),
      thresholds: Number(summary.total) ? {
        p50: Number(thresholds.p50), p90: Number(thresholds.p90), p99: Number(thresholds.p99)
      } : null,
      matches: Number(summary.matches),
      totalTokens: Number(summary.tokens),
      newest: summary.newest,
      byAgent: Object.fromEntries(mix.map(row => [row.agent, Number(row.tokens)])),
      limit,
      offset,
      entries: rows.map(row => ({
        rank: Number(row.rank),
        username: String(row.username),
        totalTokens: Number(row.total_tokens),
        requests: Number(row.requests),
        sessions: Number(row.sessions),
        costUsd: Number(row.cost_micros) / 1_000_000,
        clis: parseClis(row.clis),
        createdAt: String(row.created_at),
        updatedAt: String(row.updated_at),
      })),
    });
  } catch (error) {
    console.error("leaderboard read failed", error);
    return res.status(500).json({ ok: false, error: "Could not load the leaderboard." });
  }
}
