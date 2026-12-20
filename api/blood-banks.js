import { createClient } from "@supabase/supabase-js";
import { districts, pull, portal } from "../server/government.js";
import snapshot from "../src/data/government.json" with { type: "json" };

// Only public district names cross this boundary. No patient, donor, or GPS data.
const cache = new Map();
const {
  SUPABASE_URL,
  VITE_SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY,
  VITE_SUPABASE_ANON_KEY,
  ERAKTKOSH_AUTHORIZED,
} = process.env;
const url = SUPABASE_URL || VITE_SUPABASE_URL;
const approved =
  ERAKTKOSH_AUTHORIZED === "yes" && SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY;
const key = approved ? SUPABASE_SERVICE_ROLE_KEY : VITE_SUPABASE_ANON_KEY;
const db =
  key && /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url)
    ? createClient(url, key, {
        auth: { persistSession: false, autoRefreshToken: false },
        global: {
          fetch: (u, o) =>
            fetch(u, { ...o, signal: AbortSignal.timeout(4500) }),
        },
      })
    : null;
async function check(q) {
  const { data, error } = await q;
  if (error) throw Error("Database unavailable");
  return data;
}
async function latest(district, refresh) {
  const base = snapshot.filter((r) => !district || r.district === district);
  const byID = new Map(base.map((r) => [r.id, r]));
  let notice = "",
    fresh = [];
  if (db) {
    try {
      if (approved && refresh && district) {
        const run = await check(db.rpc("begin_bank_sync", { area: district }));
        if (run) {
          try {
            fresh = await pull(district);
            await check(db.rpc("save_bank_sync", { run, records: fresh }));
          } catch {
            fresh = [];
            notice = "Government refresh failed. Showing cached records.";
            await check(
              db
                .from("data_sync_logs")
                .update({ status: "failed" })
                .eq("id", run)
                .eq("status", "running"),
            );
          }
        } else notice = "Refresh cooldown active. Showing cached reports.";
      }
      let query = db
        .from("blood_banks")
        .select("*,inventory:blood_inventory(*)");
      if (district) query = query.eq("district", district);
      const rows = await check(query);
      for (const row of [...rows, ...fresh]) {
        const before = byID.get(row.id);
        if (
          row.source_url === portal + "bloodBankDirectory" &&
          Array.isArray(row.inventory) &&
          row.inventory.every(
            (i) =>
              Number.isInteger(i.units) &&
              i.units >= 0 &&
              typeof i.source_updated_at === "string",
          ) &&
          Date.parse(row.retrieved_at) >=
            (Date.parse(before?.retrieved_at) || 0)
        )
          byID.set(row.id, row);
      }
    } catch {
      notice =
        "Server refresh failed. Showing the bundled government snapshot.";
    }
  }
  const rows = [...byID.values()];
  cache.set(district, { rows, notice, until: Date.now() + 60000 });
  // A failed database read must never promote a fallback snapshot to live.
  return { rows, notice, liveIds: fresh.filter((r) => byID.get(r.id) === r).map((r) => r.id) };
}
export default async function handler(req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  const district =
    new URL(req.url, "http://localhost").searchParams.get("district") || "";
  const refresh = req.method === "POST";
  if (
    !["GET", "POST"].includes(req.method) ||
    (refresh && req.headers["x-bloodme-refresh"] !== "1") ||
    (district && !Object.hasOwn(districts, district))
  ) {
    res.statusCode = 400;
    return res.end(JSON.stringify({ error: "Invalid search" }));
  }
  const hit = cache.get(district);
  const data =
    !refresh && hit?.until > Date.now()
      ? { rows: hit.rows, notice: hit.notice, liveIds: [] }
      : await latest(district, refresh);
  res.end(JSON.stringify(data));
}
