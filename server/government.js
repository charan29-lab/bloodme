import { km, cities } from "../src/utils/distance.js";
export const portal =
  "https://eraktkosh.mohfw.gov.in/eraktkoshPortal/#/publicPages/";
export const component = "Packed Red Blood Cells";
export const districts = { Guntur: 548, NTR: 749 };
const supported = {
  Guntur: {
    284561: "Guntur",
    283873: "Guntur",
    28139: "Guntur",
    282626: "Guntur",
    2927: "Guntur",
    2810: "Tenali",
    283243: "Mangalagiri",
  },
  NTR: {
    283466: "Vijayawada",
    2909: "Vijayawada",
    283962: "Vijayawada",
    282628: "Vijayawada",
    28126: "Vijayawada",
  },
};
function clean(x, n = 250) {
  return typeof x === "string"
    ? x
        .replace(/[<>\x00-\x1f]/g, "")
        .trim()
        .slice(0, n)
    : "";
}
export function normalize(district, dir, stocks, retrieved_at) {
  if (
    !Object.hasOwn(districts, district) ||
    ![dir, stocks].every(
      (a) => Array.isArray(a) && a.length && a.length <= 500,
    ) ||
    !Number.isFinite(Date.parse(retrieved_at))
  )
    throw Error("Invalid government response");
  const banks = new Map();
  for (const d of dir) {
    const id = String(d?.hospitalCode);
    if (
      !Object.hasOwn(supported[district], id) ||
      +d.stateCode !== 28 ||
      +d.distId !== districts[district] ||
      !clean(d.name) ||
      !clean(d.address)
    )
      continue;
    const city = supported[district][id],
      p = [d.latitude, d.longitude];
    const valid = p.every(Number.isFinite) && km(cities[city], p) < 18;
    const s = stocks.find((x) => String(x?.hospitalCode) === id);
    const updated = clean(s?.entrydate);
    const inventory = [];
    if (
      /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(updated) &&
      Number.isFinite(Date.parse(updated.replace(" ", "T") + "Z"))
    ) {
      const c = s.components?.[component];
      const values = new Map();
      for (let field of ["available_WithQty", "not_available_WithQty"]) {
        for (let part of clean(c?.[field], 600).split(",")) {
          const m = part.trim().match(/^(AB|A|B|O)([+-])Ve\s*:\s*(\d{1,5})$/i);
          if (!m) continue;
          const g = m[1].toUpperCase() + m[2],
            v = Number(m[3]);
          if (
            (field === "not_available_WithQty" && v !== 0) ||
            (values.has(g) && values.get(g) !== v)
          )
            throw Error("Inconsistent stock fields");
          values.set(g, v);
        }
      }
      for (const [blood_group, units] of values)
        inventory.push({
          blood_group,
          component,
          units,
          source_updated_at: updated,
        });
    }
    const phone = clean(d.phone)
      .split(/[,;/]/)[0]
      .replace(/[\s()-]/g, "");
    const email = clean(d.email);
    banks.set(id, {
      id,
      name: clean(d.name),
      address: clean(d.address),
      state: "Andhra Pradesh",
      district,
      city,
      phone: /^\+?\d{10,13}$/.test(phone) ? phone : null,
      email: /^[\w.+-]+@[\w.-]+\.[a-z]+$/i.test(email) ? email : null,
      latitude: valid ? p[0] : null,
      longitude: valid ? p[1] : null,
      retrieved_at,
      source_url: portal + "bloodBankDirectory",
      inventory,
    });
  }
  if (!banks.size || ![...banks.values()].some((b) => b.inventory.length))
    throw Error("No recognized directory or inventory records");
  return [...banks.values()];
}
export async function pull(district) {
  if (
    process.env.ERAKTKOSH_AUTHORIZED !== "yes" ||
    !Object.hasOwn(districts, district)
  )
    throw Error("Government sync disabled");
  const code = districts[district];
  async function get(path) {
    const r = await fetch(
      "https://eraktkosh.mohfw.gov.in/eraktkoshPortal/eraktkosh/" + path,
      { redirect: "error", signal: AbortSignal.timeout(9000) },
    );
    if (!r.ok || !r.headers.get("content-type")?.includes("application/json"))
      throw Error("Government service unavailable");
    let body = "";
    for await (const chunk of r.body.pipeThrough(new TextDecoderStream())) {
      body += chunk;
      if (body.length > 1500000) throw Error("Oversized response");
    }
    return JSON.parse(body);
  }
  const dir = await get("bloodbank/nearest?stateCode=28&districtCode=" + code);
  await new Promise((resolve) => setTimeout(resolve, 1200));
  const stocks = await get(
    "blood-availability?stateCode=28&districtId=" + code + "&componentId=12",
  );
  return normalize(district, dir, stocks, new Date().toISOString());
}
