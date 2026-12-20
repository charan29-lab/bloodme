import { cities, km } from "../utils/distance";
import { groups, compatible } from "../utils/bloodCompatibility";
const key = "bm-v1";
export const now = () => new Date().toISOString();
export const point = (x) => [x.latitude, x.longitude];
export const coords = ([latitude, longitude]) => ({ latitude, longitude });
function seed() {
  let donors = Object.keys(cities)
    .slice(0, 4)
    .flatMap((city) =>
      groups.map((blood_group, i) => ({
        id: city + i,
        user_id: city + i,
        full_name: "Demo " + city + " " + blood_group,
        phone: "0000000000",
        age: 26,
        city,
        blood_group,
        is_available: true,
        consent_given: true,
        ...coords(cities[city].map((n) => n + 0.002 * (i + 1))),
      })),
    );
  return {
    donors,
    requests: [],
    responses: [],
    notifications: [],
    history: [
      {
        donor_id: "Guntur6",
        donation_date: "2025-02-01",
        verification_status: "Sample",
      },
    ],
  };
}
function read() {
  if (!localStorage[key]) localStorage[key] = JSON.stringify(seed());
  return JSON.parse(localStorage[key]);
}
export function nearby(ds, p) {
  return ds
    .map((d) => ({ ...d, distance: km(p, point(d)) }))
    .sort((a, b) => a.distance - b.distance);
}
export const demo = {
  load: async () => read(),
  search: async (p) =>
    nearby(
      read().donors.filter((d) => d.consent_given),
      p,
    ),
  async save(type, x, user) {
    return navigator.locks.request(key, () => {
      let s = read(),
        uid = user.id,
        r = s.requests.find((a) => a.id === x.request_id);
      function notify(user_id, title) {
        s.notifications.unshift({
          user_id,
          title,
          request_id: r.id,
          id: crypto.randomUUID(),
        });
      }
      if (type === "reset") {
        s = seed();
        for (let k of Object.keys(sessionStorage))
          if (k.startsWith("demoEmail-")) sessionStorage.removeItem(k);
      }
      if (type === "profile") {
        s.donors = s.donors.filter((d) => d.user_id !== uid);
        s.donors.push({ ...x, id: uid, user_id: uid });
      }
      if (type === "create") {
        r = {
          ...x,
          id: crypto.randomUUID(),
          created_at: now(),
          requester_id: uid,
          status: "open",
        };
        let matches = nearby(s.donors, point(r)).filter(
          (d) =>
            d.user_id !== uid &&
            d.consent_given &&
            d.is_available &&
            compatible(r.blood_group).includes(d.blood_group) &&
            d.distance <= 50,
        );
        r.matches = matches.length;
        s.requests.unshift(r);
        matches.forEach((d) =>
          notify(
            d.user_id,
            "New " + r.blood_group + " request at " + r.hospital_name,
          ),
        );
      }
      if (type === "respond") {
        if (
          r.status !== "open" ||
          s.responses.some((a) => a.request_id === r.id && a.donor_id === uid)
        )
          throw Error("Request closed or already answered");
        s.responses.push({ ...x, donor_id: uid, responded_at: now() });
        if (x.response_status === "accepted")
          notify(r.requester_id, "Donor accepted");
      }
      if (type === "close" && r.requester_id === uid && r.status === "open") {
        r.status = x.status;
        s.responses
          .filter(
            (a) => a.request_id === r.id && a.response_status === "accepted",
          )
          .forEach((a) => {
            notify(a.donor_id, "Request " + x.status);
            if (x.confirmed.includes(a.donor_id))
              s.history.push({
                donor_id: a.donor_id,
                request_id: r.id,
                donation_date: now().slice(0, 10),
                verification_status: "Requester reported",
              });
          });
      }
      if (type === "read")
        s.notifications
          .filter((n) => n.user_id === uid)
          .forEach((n) => (n.is_read = true));
      if (r) r.updated_at = now();
      localStorage[key] = JSON.stringify(s);
      return r?.id;
    });
  },
};
