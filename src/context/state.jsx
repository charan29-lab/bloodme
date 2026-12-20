import React, { createContext, useContext } from "react";
import { groups } from "../utils/bloodCompatibility";
export const Context = createContext(null),
  useApp = () => useContext(Context);
export function Groups({ select }) {
  let { group, setGroup } = useApp();
  return (
    <div className="groups">
      {groups.map((g) => (
        <button
          key={g}
          aria-pressed={group === g}
          className={group === g ? "chosen" : ""}
          onClick={() => {
            setGroup(g);
            select?.(g);
          }}
        >
          {g}
        </button>
      ))}
    </div>
  );
}
export function Group() {
  let { group, setGroup } = useApp();
  return (
    <label>
      Blood group
      <select
        name="blood_group"
        value={group}
        onChange={(e) => setGroup(e.target.value)}
      >
        {groups.map((g) => (
          <option key={g}>{g}</option>
        ))}
      </select>
    </label>
  );
}
export function Safety() {
  return (
    <p>
      Preliminary red-cell compatibility filtering only. Qualified medical
      professionals must determine transfusion compatibility, component
      requirements, donor eligibility and crossmatching.
    </p>
  );
}
export function Explore() {
  let { explore } = useApp();
  return (
    <div className="row">
      <button className="primary" onClick={() => explore("patient")}>
        Explore as Patient
      </button>
      <button onClick={() => explore("donor")}>Explore as Donor</button>
    </div>
  );
}
