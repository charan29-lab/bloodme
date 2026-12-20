import React, { useState, useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { Group, Safety, useApp } from "../context/state";
import { Location } from "./Find";
import { compatible } from "../utils/bloodCompatibility";
import { km } from "../utils/distance";
import { coords, point, now } from "../services/demoService";
const date = (x) => new Date(x).toLocaleString();
function Field({ name, label, value, type = "text", ...props }) {
  return (
    <label>
      {label}
      <input
        required
        name={name}
        type={type}
        defaultValue={value}
        maxLength={120}
        pattern={
          type === "tel"
            ? "[+]?[0-9]{10,15}"
            : type === "text"
              ? ".*\\S.*"
              : undefined
        }
        {...props}
      />
    </label>
  );
}
function Share({ r }) {
  let { toast } = useApp();
  let msg = [
    r.urgency.toUpperCase() + " BLOOD REQUIREMENT",
    "Blood Group: " + r.blood_group,
    "Units Required: " + r.units_required,
    "Hospital: " + r.hospital_name + ", " + r.hospital_address,
    "Required: " + date(r.required_at),
    "Please respond if you are available to donate.",
  ].join("\n");
  return (
    <div className="panel">
      <h3>Share request details</h3>
      <p className="whitespace-pre-line">{msg}</p>
      <div className="row">
        <button
          type="button"
          onClick={() =>
            navigator.clipboard.writeText(msg).then(
              () => toast("Request copied"),
              () => toast("Select the message to copy manually"),
            )
          }
        >
          Copy request message
        </button>
        <a
          className="btn"
          href={"https://wa.me/?text=" + encodeURIComponent(msg)}
          target="_blank"
          rel="noreferrer"
        >
          Share through WhatsApp
        </a>
      </div>
    </div>
  );
}
const localTime = () =>
  new Date(Date.now() + 7200000 - new Date().getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
export function Request() {
  let { group, place, save, nav, sandbox, busy, toast } = useApp();
  let [r, set] = useState(() => ({
    patient_name: sandbox ? "AB" : "",
    patient_age: sandbox ? 32 : "",
    units_required: 2,
    hospital_name: sandbox ? "Demo General Hospital" : "",
    hospital_address: place.city,
    required_at: localTime(),
    urgency: "Urgent",
    requester_name: sandbox ? "Demo family" : "",
    contact: sandbox ? "0000000000" : "",
  }));
  function submit(e) {
    e.preventDefault();
    if (Date.parse(r.required_at) <= Date.now())
      return toast("Choose a future time");
    save(
      "create",
      {
        ...r,
        ...coords(place.p),
        blood_group: group,
        required_at: new Date(r.required_at).toISOString(),
      },
      (id) => nav("/request/" + id),
    );
  }
  return (
    <main>
      <h1>Request blood</h1>
      <p>
        Hospital details will be visible to nearby matching donors. Keep
        personal details out of public fields.
      </p>
      <form
        onSubmit={submit}
        onChange={(e) =>
          e.target.name && set({ ...r, [e.target.name]: e.target.value })
        }
      >
        <div className="panel grid2">
          <Field
            name="patient_name"
            label="Patient initials or name"
            value={r.patient_name}
          />
          <Field
            name="patient_age"
            label="Patient age"
            type="number"
            min="0"
            max="125"
            value={r.patient_age}
          />
          <Group />
          <Field
            name="units_required"
            type="number"
            min="1"
            max="100"
            label="Units required"
            value={r.units_required}
          />
          <Field
            name="hospital_name"
            label="Hospital name"
            value={r.hospital_name}
          />
          <Field
            name="hospital_address"
            label="Hospital address"
            value={r.hospital_address}
          />
          <Field
            name="required_at"
            type="datetime-local"
            label="Required date and time"
            value={r.required_at}
          />
          <label>
            Urgency
            <select name="urgency" defaultValue={r.urgency}>
              <option>Critical</option>
              <option>Urgent</option>
              <option>Scheduled</option>
            </select>
          </label>
          <Field
            name="requester_name"
            label="Requester name"
            value={r.requester_name}
          />
          <Field
            name="contact"
            label="Contact number"
            value={r.contact}
            type="tel"
          />
          <label>
            Additional notes (private)
            <textarea maxLength={500} name="additional_notes" />
          </label>
        </div>
        <h3>Hospital search area · {place.city}</h3>
        <div className="row items-end" onChange={(e) => e.stopPropagation()}>
          <Location />
        </div>
        <Share r={{ ...r, blood_group: group }} />
        <label>
          <input
            type="checkbox"
            required
            onChange={(e) => e.stopPropagation()}
          />
          I agree to receive contact details from consenting donors.
        </label>
        <button className="primary mt-4" disabled={busy}>
          Send emergency request
        </button>
      </form>
    </main>
  );
}
export function Donate() {
  let {
    user,
    donor: d,
    setGroup,
    place,
    setPlace,
    save,
    nav,
    busy,
    sandbox,
  } = useApp();
  useEffect(() => {
    if (d) {
      setGroup(d.blood_group);
      setPlace({ city: d.city, p: point(d) });
    }
  }, []);
  function submit(e) {
    e.preventDefault();
    let x = Object.fromEntries(new FormData(e.target));
    if (sandbox) sessionStorage.setItem("demoEmail-" + user.id, x.email);
    delete x.email;
    save(
      "profile",
      {
        ...x,
        ...coords(place.p),
        city: place.city,
        is_available: !!x.is_available,
        consent_given: !!x.consent_given,
        last_donation_date: x.last_donation_date || null,
      },
      () => nav("/donor/dashboard"),
    );
  }
  return (
    <main>
      <h1>{d ? "Profile settings" : "Become a donor"}</h1>
      <p>
        Use your account email. Your location helps match requests. Sharing your
        phone requires separate consent per acceptance.
      </p>
      <form onSubmit={submit} className="panel grid2 items-end">
        <Field name="full_name" label="Full name" value={d?.full_name} />
        <Field
          name="email"
          label="Email"
          type="email"
          readOnly={!sandbox}
          value={
            user.email ||
            sessionStorage.getItem("demoEmail-" + user.id) ||
            "demo@example.invalid"
          }
        />
        <Field
          name="phone"
          label="Phone with country code"
          type="tel"
          value={d?.phone}
        />
        <Field
          name="age"
          label="Age"
          type="number"
          min="18"
          max="120"
          value={d?.age}
        />
        <Group />
        <Field
          name="last_donation_date"
          label="Last donation (optional)"
          type="date"
          required={false}
          max={now().slice(0, 10)}
          value={d?.last_donation_date || ""}
        />
        <Location key={place.city} />
        <small>
          Selected {place.city} · {place.p.map((n) => n.toFixed(4)).join(", ")}
        </small>
        <label>
          Notification preference
          <select
            name="notification_preference"
            defaultValue={d?.notification_preference}
          >
            <option>In-app</option>
            <option>Email (preference only)</option>
          </select>
        </label>
        <label>
          <input
            type="checkbox"
            name="is_available"
            defaultChecked={d?.is_available ?? true}
          />
          Available
        </label>
        <label>
          <input
            type="checkbox"
            name="consent_given"
            defaultChecked={d?.consent_given}
          />
          I consent to receiving blood requests
        </label>
        <button className="primary" disabled={busy}>
          Save profile
        </button>
      </form>
    </main>
  );
}
function Card({ r, d, answered }) {
  let { save, busy, toast } = useApp(),
    [screen, set] = useState(false);
  function respond(yes, share = false) {
    save(
      "respond",
      {
        request_id: r.id,
        donor_id: d.id,
        response_status: yes ? "accepted" : "declined",
        screening_status: yes ? "submitted" : "skipped",
        contact_sharing_consent: share,
      },
      () => toast("Response saved"),
    );
  }
  function submit(e) {
    e.preventDefault();
    let f = new FormData(e.target);
    if ([0, 1, 2, 3].some((i) => f.get(i) !== (i < 2 ? "No" : "Yes")))
      return toast(
        "Please consult the blood bank before accepting. You can decline for now.",
      );
    respond(true, f.has("share"));
  }
  return (
    <article className="panel">
      <b>
        {r.urgency} · {r.blood_group} · {r.units_required} units
      </b>
      <h3>{r.hospital_name}</h3>
      <p>
        {r.hospital_address} · ~{Math.ceil(km(point(d), point(r)))} km ·{" "}
        {r.status}
        <br />
        Posted {date(r.created_at)} · Needed {date(r.required_at)}
      </p>
      {!answered && (
        <>
          <div className="row">
            <button className="primary" onClick={() => set(true)}>
              Accept
            </button>
            <button disabled={busy} onClick={() => respond(false)}>
              Decline
            </button>
          </div>
          {screen && (
            <form onSubmit={submit}>
              <h3>Preliminary screening</h3>
              {[
                "Have you recently donated blood?",
                "Are you currently ill?",
                "Do you feel well?",
                "Are you willing to visit the hospital?",
              ].map((q, i) => (
                <label key={q}>
                  {q}
                  <select name={i} required defaultValue="">
                    <option value="">Choose</option>
                    <option>Yes</option>
                    <option>No</option>
                  </select>
                </label>
              ))}
              <label>
                <input type="checkbox" name="share" />
                Share my name and phone with this requester
              </label>
              <p>
                Final eligibility will be confirmed by the blood bank or medical
                professional.
              </p>
              <button disabled={busy} className="primary">
                Confirm acceptance
              </button>
            </form>
          )}
        </>
      )}
    </article>
  );
}
export function Dashboard() {
  let { donor: d, data, save, busy, user } = useApp();
  if (!d)
    return (
      <main>
        <h1>Welcome</h1>
        <div className="row">
          <Link className="btn primary" to="/donate">
            Register as donor
          </Link>
          <Link to="/inbox">My requests</Link>
        </div>
      </main>
    );
  let id = d.id,
    profile = { ...d };
  for (let k of ["id", "user_id", "created_at", "updated_at", "role"])
    delete profile[k];
  let replies = data.responses.filter((a) => a.donor_id === id),
    answered = (r) => replies.find((a) => a.request_id === r.id);
  let pending = data.requests.filter(
    (r) =>
      r.status === "open" &&
      r.requester_id !== user.id &&
      !answered(r) &&
      d.is_available &&
      d.consent_given &&
      compatible(r.blood_group).includes(d.blood_group) &&
      km(point(d), point(r)) <= 50,
  );
  let accepted = data.requests.filter(
      (r) => answered(r)?.response_status === "accepted",
    ),
    history = data.history.filter((h) => h.donor_id === id);
  return (
    <main>
      <h1>Welcome, {d.full_name}</h1>
      <div className="row">
        <span className="tag">{d.blood_group}</span>
        <button
          aria-pressed={d.is_available}
          disabled={busy}
          onClick={() =>
            save("profile", { ...profile, is_available: !d.is_available })
          }
        >
          Available · {d.is_available ? "Yes" : "No"}
        </button>
        <Link to="/donate">Profile settings</Link>
      </div>
      <p>
        Last donation · {d.last_donation_date || "Not recorded"}
        <br />
        Readiness ·{" "}
        {d.is_available && d.consent_given
          ? "Screening required"
          : "Requests paused"}
      </p>
      <Safety />
      <h2>Nearby emergency requests</h2>
      {pending.length
        ? pending.map((r) => <Card key={r.id} r={r} d={d} />)
        : "No matching requests."}
      <h2>Accepted requests</h2>
      {accepted.length
        ? accepted.map((r) => <Card key={r.id} r={r} d={d} answered />)
        : "None yet."}
      <h2>Donation history</h2>
      {history.length
        ? history.map((h, i) => (
            <p key={i}>
              {h.donation_date} · {h.verification_status}
            </p>
          ))
        : "No donations recorded."}
    </main>
  );
}
export function Track() {
  let { id } = useParams(),
    { data, user, save, busy, sandbox } = useApp(),
    [confirmed, set] = useState([]);
  let r = data.requests.find((a) => a.id === id && a.requester_id === user.id);
  if (!r)
    return (
      <main>
        Request unavailable. <Link to="/inbox">My requests</Link>
      </main>
    );
  let replies = data.responses.filter((a) => a.request_id === id),
    yes = replies.filter((a) => a.response_status === "accepted"),
    open = r.status === "open",
    done = r.status === "fulfilled";
  function close(status) {
    if (
      confirm(
        status === "fulfilled"
          ? "Mark fulfilled? Only checked donors will be recorded as having donated."
          : "Cancel request?",
      )
    )
      save("close", {
        request_id: id,
        status,
        confirmed: status === "fulfilled" ? confirmed : [],
      });
  }
  return (
    <main>
      <h1>
        {open
          ? "Request created"
          : done
            ? "Request completed"
            : "Request cancelled"}
      </h1>
      <small className="break-all">Request ID · {id}</small>
      <div className="panel">
        <b>
          {r.blood_group} · {r.units_required} units · {r.urgency} · {r.status}
        </b>
        <h2>{r.hospital_name}</h2>
        <p>
          {r.hospital_address} · Required {date(r.required_at)}
        </p>
        <h3 aria-live="polite">
          {replies.length} responses · {yes.length} accepted
        </h3>
        <small>Last updated {date(r.updated_at)}</small>
        {yes.map((a, i) => {
          let d = data.donors.find((x) => x.id === a.donor_id);
          return (
            <div className="panel" key={i}>
              <h3>
                {a.contact_sharing_consent && d
                  ? d.full_name
                  : "Donor " + (i + 1)}
              </h3>
              {open && a.contact_sharing_consent && d ? (
                <div className="row">
                  {sandbox ? "Simulated contact · " : ""}
                  {d.phone}
                  <a
                    className="btn"
                    onClick={
                      sandbox
                        ? (e) => {
                            e.preventDefault();
                            alert("Demo call simulated. No call placed.");
                          }
                        : undefined
                    }
                    href={"tel:" + d.phone}
                  >
                    Call donor
                  </a>
                  <a
                    className="btn"
                    onClick={
                      sandbox
                        ? (e) => {
                            e.preventDefault();
                            alert("Demo chat simulated. No message sent.");
                          }
                        : undefined
                    }
                    href={"https://wa.me/" + d.phone.replace(/\D/g, "")}
                  >
                    WhatsApp donor
                  </a>
                </div>
              ) : (
                <p>Contact private</p>
              )}
              {open && (
                <label>
                  <input
                    type="checkbox"
                    onChange={(e) =>
                      set(
                        e.target.checked
                          ? [...confirmed, a.donor_id]
                          : confirmed.filter((v) => v !== a.donor_id),
                      )
                    }
                  />
                  Hospital confirmed this donation
                </label>
              )}
            </div>
          );
        })}
      </div>
      {open && (
        <div className="row">
          <button
            className="primary"
            disabled={busy}
            onClick={() => close("fulfilled")}
          >
            Mark fulfilled
          </button>
          <button disabled={busy} onClick={() => close("cancelled")}>
            Cancel request
          </button>
        </div>
      )}
      <h2>Request timeline</h2>
      {[
        "Request created",
        "Matching donors identified · " + r.matches,
        "Donors notified in app",
        "Donor accepted",
        "Hospital verification pending",
        "Donation confirmed by requester",
        "Request completed",
      ].map((s, i) => (
        <p key={s}>
          {[
            true,
            r.matches > 0,
            r.matches > 0,
            yes.length > 0,
            open && yes.length > 0,
            data.history.some((h) => h.request_id === id),
            done,
          ][i]
            ? "🟢"
            : "○"}{" "}
          {s}
        </p>
      ))}
      <Share r={r} />
    </main>
  );
}
