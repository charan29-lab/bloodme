import { Region, Official } from "../components/maps/Official";
import { availability, packed } from "../services/government";
import React, { useEffect, useState, lazy, Suspense } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Activity,
  Search,
  HeartHandshake,
  MapPin,
  Hospital,
  Navigation,
  Users,
  ArrowRight,
  Droplet,
} from "lucide-react";
import { Group, Groups, Safety, Explore, useApp } from "../context/state";
import { cities } from "../utils/distance";
import { compatible } from "../utils/bloodCompatibility";
import { banks } from "../services/bloodBankService";
import { point } from "../services/demoService";
const Map = lazy(() => import("../components/maps/Map"));
export function Location({ geoOnly = false, next, label = "Continue" }) {
  let { place, setPlace, toast } = useApp(),
    [value, set] = useState(place.city),
    [waiting, wait] = useState(false);
  function geo() {
    if (!navigator.geolocation) return toast("Choose a city manually");
    wait(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords: c }) => {
        wait(false);
        set("Current location");
        setPlace({ city: "Current location", p: [c.latitude, c.longitude] });
        next?.();
      },
      () => {
        wait(false);
        toast("Location unavailable. Choose a city manually.");
      },
      { timeout: 9000 },
    );
  }
  function apply() {
    let city = Object.keys(cities).find(
      (k) => k.toLowerCase() === value.trim().toLowerCase(),
    );
    if (city) setPlace({ city, p: cities[city] });
    else if (value !== place.city)
      return toast("Select a supported city from the list");
    next?.();
  }
  return (
    <>
      {!geoOnly && (
        <>
          <label>
            Location
            <input
              type="search"
              required
              onBlur={(e) => {
                if (
                  !Object.hasOwn(cities, e.target.value) &&
                  e.target.value !== place.city
                ) {
                  toast("Choose a supported city. Kept " + place.city);
                  set(place.city);
                }
              }}
              list="cities"
              value={value}
              onChange={(e) => {
                set(e.target.value);
                if (Object.hasOwn(cities, e.target.value))
                  setPlace({ city: e.target.value, p: cities[e.target.value] });
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  apply();
                }
              }}
            />
            <datalist id="cities">
              {Object.keys(cities).map((c) => (
                <option key={c}>{c}</option>
              ))}
            </datalist>
          </label>
        </>
      )}
      <button type="button" disabled={waiting} onClick={geo}>
        <Navigation />
        {waiting ? "Locating…" : "Use my location"}
      </button>
      {next && (
        <button type="button" className="primary" onClick={apply}>
          <Search />
          {label}
        </button>
      )}
    </>
  );
}
export function Home() {
  let { nav } = useApp();
  return (
    <>
      <div className="hero">
        <div className="wrap split">
          <div>
            <span className="tag">
              <Activity /> Emergency Blood Assistance
            </span>
            <h1>
              Find Blood.
              <br />
              <b>Save Lives.</b>
            </h1>
            <p>
              Connect with nearby blood donors and blood banks when every second
              matters.
            </p>
            <div className="row">
              <Link className="btn primary" to="/find-blood">
                <Search />
                Find Blood Now
              </Link>
              <Link className="btn" to="/donate">
                <HeartHandshake />
                Become a Donor
              </Link>
            </div>
          </div>
          <div className="art">
            <img
              src="/images/heart.svg"
              width="600"
              height="460"
              alt="Heart with a pulse"
            />
            <span>
              <Users />
              Nearby donors
            </span>
            <span>
              <Hospital />
              Blood banks
            </span>
          </div>
        </div>
      </div>
      <div className="wrap panel quick">
        <h3 className="row">
          <Droplet fill="#dc2626" color="#dc2626" />
          Emergency blood finder
        </h3>
        <div className="finder">
          <Group />
          <Location
            label="Search nearby"
            next={() => nav("/find-blood", { state: 3 })}
          />
        </div>
      </div>
      <section className="wrap">
        <Explore />
        <About />
      </section>
    </>
  );
}
export function About() {
  let { nav } = useApp();
  return (
    <>
      <h2>How BLOOD ME works</h2>
      <p>
        Our mission is to bring scattered blood appeals into one place so
        families can reach willing donors faster.
      </p>
      <div className="grid3">
        {[
          [
            MapPin,
            "Choose your area",
            "Select a blood group and a city or use your location.",
          ],
          [
            Hospital,
            "Call blood banks",
            "Check nearby centres and confirm stock directly.",
          ],
          [
            HeartHandshake,
            "Connect with donors",
            "Post a request and follow responses in real time.",
          ],
        ].map(([Icon, title, p]) => (
          <div className="panel" key={title}>
            <Icon className="icon" />
            <h3>{title}</h3>
            <p>{p}</p>
          </div>
        ))}
      </div>
      <h2>Find your blood group</h2>
      <Groups select={() => nav("/find-blood", { state: 2 })} />
      <Safety />
      <h2>Community impact</h2>
      <p>
        Patients can track responses without publishing numbers on social media.
        Donors control availability and contact sharing. Exact matches appear
        first, followed by nearby potentially compatible groups.
      </p>
      <Link className="btn" to="/blood-banks">
        Discover blood banks <ArrowRight />
      </Link>
      <h2>Frequently asked questions</h2>
      {[
        [
          "Is blood availability guaranteed?",
          "No. Contact the blood bank to confirm current blood availability.",
        ],
        [
          "Who sees my details?",
          "Matching donors see hospital and request details. Donor phone numbers are shared with the requester only with permission. Demo records are visible to anyone using this browser.",
        ],
        [
          "Is this an emergency service?",
          "BLOOD ME is an independent demonstration platform, not an official government or emergency medical service.",
        ],
      ].map(([q, a]) => (
        <details key={q}>
          <summary>{q}</summary>
          <p>{a}</p>
        </details>
      ))}
      <h2>Every Drop Matters. Every Second Counts.</h2>
      <Link className="btn primary" to="/donate">
        Become a Donor
      </Link>
    </>
  );
}
export function Finder({ directory }) {
  let { place, group, service, user, sandbox } = useApp(),
    { state } = useLocation(),
    [step, go] = useState(directory ? 3 : state || 1),
    [radius, set] = useState(50),
    [result, load] = useState(null),
    [focus, show] = useState(null),
    [exact, toggle] = useState(false),
    [available, filter] = useState(true),
    [reported, setReported] = useState(false),
    [component, setComponent] = useState(packed),
    [query, search] = useState(0),
    scrollResults = React.useRef(false),
    refreshNext = React.useRef(false),
    [map, view] = useState(true);
  useEffect(() => {
    let active = true;
    load(null);
    show(null);
    const refresh = refreshNext.current;
    refreshNext.current = false;
    if (step >= 3)
      (step === 3
        ? banks(place, refresh)
        : service.search(place.p).then((rows) => ({ rows }))
      )
        .then((data) => {
          if (active) load({ ...data, time: new Date().toLocaleTimeString() });
        })
        .catch(() => {
          if (active) load({ rows: [], error: true });
        });
    return () => {
      active = false;
    };
  }, [step, place, service, query]);
  useEffect(() => {
    if (result && scrollResults.current) {
      scrollResults.current = false;
      document
        .getElementById("bank-results")
        ?.scrollIntoView({ block: "start" });
    }
  }, [result]);
  function submit(refresh = false) {
    scrollResults.current = true;
    refreshNext.current = refresh;
    search((n) => n + 1);
    document.getElementById("bank-results")?.scrollIntoView({ block: "start" });
  }
  const distanceControl = (
    <label>
      Distance
      <select value={radius} onChange={(e) => set(+e.target.value)}>
        {[5, 10, 25, 50].map((n) => (
          <option key={n} value={n}>
            {n} km
          </option>
        ))}
      </select>
    </label>
  );
  let rows =
    result?.rows.filter((r) => r.distance === null || r.distance <= radius) ||
    [];
  if (step === 3 && reported)
    rows = rows.filter((r) =>
      r.inventory?.some(
        (i) =>
          i.component === component && i.blood_group === group && i.units > 0,
      ),
    );
  if (step === 4)
    rows = rows
      .filter(
        (d) =>
          d.user_id !== user?.id &&
          (!available || d.is_available) &&
          (exact
            ? group === d.blood_group
            : compatible(group).includes(d.blood_group)),
      )
      .sort(
        (a, b) =>
          Number(b.blood_group === group) - Number(a.blood_group === group),
      );
  return (
    <main className={step === 3 ? "bank-page" : ""}>
      {!directory && (
        <div className="row mb-5">
          {["Blood group", "Location", "Blood banks", "Donors"].map((n, i) => (
            <button
              key={n}
              className={step === i + 1 ? "primary" : ""}
              onClick={() => go(i + 1)}
            >
              {i + 1}. {n}
            </button>
          ))}
        </div>
      )}
      <h1>
        {
          [
            "",
            "Which blood group?",
            "Choose a location",
            "Nearby blood banks",
            "Nearby donors",
          ][step]
        }
      </h1>
      {step === 1 ? (
        <Groups select={() => go(2)} />
      ) : (
        <>
          <p>
            {!directory && group + " · "}
            {place.city} · {place.p.map((v) => v.toFixed(3)).join(", ")}
          </p>
          {step === 3 && (
            <Region
              distance={distanceControl}
              component={component}
              setComponent={setComponent}
            >
              <div className="row">
                <button
                  className="primary"
                  disabled={!result}
                  onClick={() => submit()}
                >
                  <Search />
                  Find Available Blood
                </button>
                <Location geoOnly />
                <button disabled={!result} onClick={() => submit(true)}>
                  Refresh reports
                </button>
              </div>
            </Region>
          )}
          {step === 2 && (
            <div className="row items-end mb-5">
              <Location
                key={place.city}
                next={() => go(3)}
                label="Find Available Blood"
              />
            </div>
          )}
          {step >= 3 && (
            <div className="row items-end">
              {step === 4 && distanceControl}
              {step === 3 ? (
                <>
                  <label>
                    <input
                      type="checkbox"
                      checked={reported}
                      onChange={(e) => setReported(e.target.checked)}
                    />
                    Only reports with units above zero
                  </label>
                  <button onClick={() => view(!map)}>
                    {map ? "List only" : "Show map"}
                  </button>
                </>
              ) : (
                <>
                  <Group />
                  <label>
                    <input
                      type="checkbox"
                      checked={exact}
                      onChange={() => toggle(!exact)}
                    />
                    Exact only
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={available}
                      onChange={() => filter(!available)}
                    />
                    Available only
                  </label>
                </>
              )}
            </div>
          )}
          {step === 3 && (
            <>
              <div id="bank-results" aria-live="polite">
                {result && (
                  <>
                    <h3>
                      {rows.length} centres for {group} in {place.city}
                    </h3>
                    <small>
                      {component} / {radius} km
                    </small>
                    {result.notice && (
                      <p role="alert">
                        {result.notice}{" "}
                        <button onClick={() => submit(true)}>Retry</button>
                      </p>
                    )}
                  </>
                )}
              </div>
              {
                <button className="my-4" onClick={() => go(4)}>
                  Unable to find blood? Search nearby donors. <ArrowRight />
                </button>
              }
              {result && (
                <small className="block my-3">
                  Searched {result.time} /{" "}
                  <a
                    className="underline"
                    href={availability}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Verify on e-RaktKosh
                  </a>{" "}
                  {rows[0]?.source.startsWith("Demo") &&
                    "· No live results. Fictional locations only."}
                </small>
              )}
              <div
                className={
                  map && rows.some((r) => r.distance !== null)
                    ? "bank-layout"
                    : ""
                }
              >
                {map && rows.some((r) => r.distance !== null) && (
                  <aside>
                    <Suspense fallback="Loading map…">
                      <Map
                        p={place.p}
                        rows={rows.filter((r) => r.distance !== null)}
                        focus={focus}
                      />
                    </Suspense>
                  </aside>
                )}
                <div>
                  {rows.map((r, i) => (
                    <div className="panel" key={i}>
                      <b>{r.source}</b>
                      <h3>{r.name}</h3>
                      {r.source === "e-RaktKosh" && (
                        <Official bank={r} component={component} />
                      )}
                      {r.source !== "e-RaktKosh" && (
                        <p>
                          {group} / {component} / Availability unknown
                        </p>
                      )}
                      <p>
                        {r.address} ·{" "}
                        {r.distance === null
                          ? "Distance unknown (outside radius filtering)"
                          : r.distance.toFixed(1) + " km"}
                      </p>
                      <div className="row">
                        {r.phone && (
                          <a className="btn" href={"tel:" + r.phone}>
                            Call {r.phone}
                          </a>
                        )}
                        <a
                          className="btn"
                          target="_blank"
                          rel="noreferrer"
                          href={
                            "https://www.google.com/maps/dir/?api=1&destination=" +
                            (r.distance === null
                              ? encodeURIComponent(r.name + ", " + r.address)
                              : point(r))
                          }
                        >
                          Directions
                        </a>
                        {r.distance !== null && (
                          <button
                            onClick={() => {
                              view(true);
                              show(point(r));
                              setTimeout(
                                () =>
                                  document
                                    .querySelector(".leaflet-container")
                                    ?.scrollIntoView(),
                                150,
                              );
                            }}
                          >
                            View on map
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
          {step === 4 && (
            <>
              <Safety />
              <Link to="/request-blood" className="btn primary">
                Create emergency request
              </Link>
              <p>
                {sandbox ? "Demo donors" : "Anonymous donors"} · Requests reach
                available compatible donors within 50 km.
              </p>
              {rows.map((d, i) => (
                <div className="panel row" key={i}>
                  <b>{d.blood_group}</b> Donor {i + 1} · {Math.ceil(d.distance)}{" "}
                  km approx. · {d.is_available ? "Available" : "Away"}
                </div>
              ))}
            </>
          )}
          {step >= 3 &&
            (!result ? (
              <p role="status" className="animate-pulse">
                Searching nearby…
              </p>
            ) : (
              !rows.length && (
                <p>
                  <button onClick={() => submit(true)}>Retry search</button>{" "}
                  {result.error
                    ? "Search unavailable. Please retry."
                    : "No matching results. Try a wider distance or change filters."}
                </p>
              )
            ))}
        </>
      )}
    </main>
  );
}
