import snapshot from "../data/government.json";

import { km, cities } from "../utils/distance";
import { point } from "./demoService";
export const directory =
  "https://eraktkosh.mohfw.gov.in/eraktkoshPortal/#/publicPages/bloodBankDirectory";
export const availability = directory.replace(
  "bloodBankDirectory",
  "bloodAvailabilitySearch",
);
export const packed = "Packed Red Blood Cells";
export const areas = {
  Guntur: ["Andhra Pradesh", "Guntur"],
  Vijayawada: ["Andhra Pradesh", "NTR"],
  Tenali: ["Andhra Pradesh", "Guntur"],
  Mangalagiri: ["Andhra Pradesh", "Guntur"],
  Hyderabad: ["Telangana", "Hyderabad"],
  Chennai: ["Tamil Nadu", "Chennai"],
  Bengaluru: ["Karnataka", "Bengaluru Urban"],
};

export async function government(place, refresh = false) {
  const district = areas[place.city]?.[1];
  const query = ["Guntur", "NTR"].includes(district)
    ? "?district=" + district
    : "";
  let rows = snapshot,
    notice = "",
    liveIds = [];
  try {
    const res = await fetch("/api/blood-banks" + query, {
      cache: "no-store",
      signal: AbortSignal.timeout(refresh ? 32000 : 7500),
      ...(refresh
        ? { method: "POST", headers: { "X-Bloodme-Refresh": "1" } }
        : {}),
    });
    if (!res.ok) throw Error();
    const data = await res.json();
    if (
      !data.rows?.length ||
      !data.rows.every(
        (r) =>
          r.source_url === directory &&
          Object.hasOwn(areas, r.city) &&
          Array.isArray(r.inventory) &&
          Number.isFinite(Date.parse(r.retrieved_at)),
      )
    )
      throw Error();
    rows = data.rows;
    notice = data.notice;
    liveIds = data.liveIds || [];
  } catch {
    notice =
      "Server unavailable. Showing saved government records where available.";
  }
  const matches = rows
    .filter((r) =>
      place.city === "Current location"
        ? km(place.p, cities[r.city]) < 70
        : r.city === place.city,
    )
    .map((r) => ({
      ...r,
      source: "e-RaktKosh",
      live: liveIds.includes(r.id),
      distance:
        Number.isFinite(r.latitude) && Number.isFinite(r.longitude)
          ? km(place.p, point(r))
          : null,
    }))
    .sort((a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity));
  return { rows: matches, notice };
}
