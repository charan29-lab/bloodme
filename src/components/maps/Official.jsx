import React from "react";
import { ShieldCheck } from "lucide-react";
import { Group, useApp } from "../../context/state";
import { cities } from "../../utils/distance";
import { availability, packed, areas } from "../../services/government";
const options = (values) =>
  [...new Set(values)].map((v) => <option key={v}>{v}</option>);
export function Region({ component, setComponent, distance, children }) {
  const { place, setPlace } = useApp(),
    [state, district] = areas[place.city] || [];
  const names = Object.keys(areas);
  function select(city) {
    setPlace({ city, p: cities[city] });
  }
  return (
    <div className="panel">
      <div className="grid2">
        <label>
          State
          <select
            aria-label="State"
            value={state || ""}
            onChange={(e) =>
              select(names.find((c) => areas[c][0] === e.target.value))
            }
          >
            {!state && (
              <option disabled value="">
                Current location
              </option>
            )}
            {options(names.map((c) => areas[c][0]))}
          </select>
        </label>
        <label>
          District
          <select
            aria-label="District"
            value={district || ""}

            onChange={(e) =>
              select(
                names.find(
                  (c) =>
                    (!state || areas[c][0] === state) &&
                    areas[c][1] === e.target.value,
                ),
              )
            }
          >
            {!state && (
              <option value="" disabled>
                Choose a district
              </option>
            )}
            {options(
              names
                .filter((c) => !state || areas[c][0] === state)
                .map((c) => areas[c][1]),
            )}
          </select>
        </label>
        <label>
          City
          <select
            value={state ? place.city : ""}
            aria-label="City"
            onChange={(e) => select(e.target.value)}
          >
            {!state && (
              <option value="" disabled>
                Choose a city
              </option>
            )}
            {options(
              names.filter(
                (c) =>
                  !state || (areas[c][0] === state && areas[c][1] === district),
              ),
            )}
          </select>
        </label>
        <Group />
        <label>
          Blood component
          <select
            value={component}
            onChange={(e) => setComponent(e.target.value)}
          >
            {options([
              packed,
              "Whole Blood",
              "Platelets",
              "Fresh Frozen Plasma",
            ])}
          </select>
        </label>
        {distance}
      </div>
      <p>
        {component === packed
          ? "Packed red cell reports cover selected centres in Guntur and NTR districts."
          : "No local reports for this component. Call a listed centre to confirm."}{" "}
        Availability may change. Contact the blood bank to confirm current blood
        availability.
      </p>
      {children}
    </div>
  );
}
export function Official({ bank, component }) {
  const { group } = useApp();
  const aged = Date.now() - Date.parse(bank.retrieved_at) > 86400000;
  const stock = bank.inventory.find(
    (x) => x.component === component && x.blood_group === group,
  );
  return (
    <>
      <div className="row">
        <ShieldCheck />{" "}
        <strong>Data sourced from e-RaktKosh, Government of India.</strong>
      </div>
      <p>
        {bank.state} · {bank.district} · {bank.city} · ID {bank.id}
      </p>
      <div className="bg-amber-50 text-amber-950 p-4 mb-3 rounded-lg">
        <strong>
          {bank.live
            ? "Live government response"
            : aged
              ? "Cached report (over 24 hours old)"
              : "Cached report"}{" "}
          · {group} · {component}
        </strong>
        <div>
          {stock
            ? (bank.live
                ? "Source-reported units: "
                : "Previously reported units: ") + stock.units
            : "No report for this selection"}
          .{" "}
          {bank.live && stock
            ? "Confirm before travelling."
            : "Current availability unknown."}
        </div>
        {stock && (
          <div>
            Source last updated {stock.source_updated_at.replace("T", " ")}{" "}
            (portal time)
          </div>
        )}
        <div>Retrieved {new Date(bank.retrieved_at).toLocaleString()}</div>
      </div>
      <div className="row mb-4">
        <a
          className="underline"
          href={bank.source_url}
          target="_blank"
          rel="noreferrer"
        >
          Official source
        </a>
        <a
          className="underline"
          href={availability}
          target="_blank"
          rel="noreferrer"
        >
          Verify stock
        </a>
        {bank.email && (
          <a className="underline" href={"mailto:" + bank.email}>
            {bank.email}
          </a>
        )}
      </div>
    </>
  );
}
