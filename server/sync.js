import { createClient } from "@supabase/supabase-js";
import { pull, districts } from "./government.js";
import snapshot from "../src/data/government.json" with { type: "json" };
const {
  SUPABASE_URL: url,
  SUPABASE_SERVICE_ROLE_KEY: key,
  ERAKTKOSH_AUTHORIZED: permission,
} = process.env;
if (
  permission !== "yes" ||
  !key ||
  !url ||
  !/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url)
)
  throw Error(
    "Set server credentials and confirm government access permissions first",
  );
const db = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
  global: {
    fetch: (url, options) =>
      fetch(url, { ...options, signal: AbortSignal.timeout(10000) }),
  },
});
async function check(q) {
  const { data, error } = await q;
  if (error) throw Error("Database operation failed");
  return data;
}
for (const district of Object.keys(districts)) {
  const run = await check(db.rpc("begin_bank_sync", { area: district }));
  if (!run) {
    console.log(district, "cooldown");
    continue;
  }
  try {
    const rows = process.argv.includes("--snapshot")
      ? snapshot.filter((r) => r.district === district)
      : await pull(district);
    await check(db.rpc("save_bank_sync", { run, records: rows }));
    console.log(district, rows.length, "facilities stored");
  } catch {
    await check(
      db
        .from("data_sync_logs")
        .update({ status: "failed" })
        .eq("id", run)
        .eq("status", "running"),
    );
    throw Error("Sync failed. Previous cache retained.");
  }
}
