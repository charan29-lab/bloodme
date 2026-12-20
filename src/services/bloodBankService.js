import { government } from "./government";
import { cities, km } from "../utils/distance";
import { coords, nearby } from "./demoService";
export async function banks(place, refresh) {
  const p = place.p;
  const official = await government(place, refresh);
  if (official.rows.length) return official;
  try {
    let q =
      "[out:json][timeout:8];nwr(around:50000," +
      p.join(",") +
      ')[~"^(amenity|healthcare)$"~"^blood_bank$"];out center;';
    let res = await fetch(
      "https://overpass-api.de/api/interpreter?data=" + encodeURIComponent(q),
      { signal: AbortSignal.timeout(6500) },
    );
    let rows = (await res.json()).elements.map((e) => {
      let t = e.tags,
        c = e.center || e;
      return {
        name: t.name || "Blood bank",
        address:
          t["addr:full"] ||
          [t["addr:street"], t["addr:city"]].filter(Boolean).join(", "),
        phone: t.phone || t["contact:phone"],
        latitude: c.lat,
        longitude: c.lon,
        source: "OpenStreetMap · Overpass",
      };
    });
    const valid = rows.filter(
      (r) => Number.isFinite(r.latitude) && Number.isFinite(r.longitude),
    );
    if (valid.length)
      return {
        rows: nearby(valid, p),
        notice:
          "No government records for this city. Directory only. Stock unknown.",
      };
  } catch {
    /* unavailable */
  }
  let city = Object.keys(cities).find((c) => km(p, cities[c]) < 12);
  return {
    notice: "No matching government or map records. Availability unknown.",
    rows: city
      ? nearby(
          [
            "Central Blood Centre",
            "Community Blood Bank",
            "City Donation Centre",
          ].map((name, i) => ({
            name,
            address: city,
            source: "Demo · fictional",
            ...coords(cities[city].map((n) => n + [0.009, -0.018, 0.032][i])),
          })),
          p,
        )
      : [],
  };
}
