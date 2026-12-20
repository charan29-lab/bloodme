import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { normalize, pull } from "./server/government.js";
import records from "./src/data/government.json" with { type: "json" };
assert.equal(new Set(records.map((r) => r.id)).size, 12);
assert(
  records.every((b) =>
    b.inventory.every((i) => Number.isInteger(i.units) && i.units >= 0),
  ),
);
assert.throws(() => normalize("Guntur", [], [], null));
await assert.rejects(pull("unsupported"));
const d = {
  hospitalCode: 28139,
  name: "Test",
  address: "Test",
  stateCode: 28,
  distId: 548,
};
const stock = {
  hospitalCode: 28139,
  entrydate: "2026-01-01 10:00:00",
  components: {
    "Packed Red Blood Cells": { available_WithQty: "O+Ve : 2, Oh+Ve : 4" },
  },
};
const parsed = normalize("Guntur", [d, d], [stock], new Date().toISOString());
assert.equal(parsed.length, 1);
assert.equal(parsed[0].inventory.length, 1);
assert.equal(parsed[0].inventory[0].units, 2);
const pg = new PGlite();
try {
  await pg.exec(
    "create role anon;create role authenticated;create role service_role bypassrls;",
  );
  await pg.exec(readFileSync("supabase/government.sql", "utf8"));
  for (const district of ["Guntur", "NTR"]) {
    const start = async () =>
      (await pg.query("select begin_bank_sync($1) as ticket", [district]))
        .rows[0].ticket;
    const ticket = await start();
    assert(ticket);
    assert.equal(await start(), null);
    await pg.query("select save_bank_sync($1,$2)", [
      ticket,
      JSON.stringify(records.filter((r) => r.district === district)),
    ]);
  }
  await pg.exec("set role anon");
  assert.equal((await pg.query("select * from blood_banks")).rows.length, 12);
  assert.equal(
    (await pg.query("select * from blood_inventory")).rows.length,
    96,
  );
  await assert.rejects(pg.exec("select * from data_sync_logs"));
  await assert.rejects(pg.exec("delete from blood_banks"));
  await assert.rejects(pg.exec("select begin_bank_sync('NTR')"));
  console.log(
    "Bank normalization, snapshot, sync cooldown, transaction and read policies passed",
  );
} finally {
  await pg.close();
}
