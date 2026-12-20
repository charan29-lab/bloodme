import { db, check } from "./supabase";
export const live = {
  search: ([lat, lng]) => check(db.rpc("nearby", { lat, lng })),
  async load(user) {
    if (!user) return {};
    let [
      donors,
      requests,
      responses,
      notifications,
      history,
      profile,
      contacts,
      feed,
    ] = await Promise.all(
      [
        "donors",
        "blood_requests",
        "donor_responses",
        "notifications",
        "donations",
        "profiles",
      ]
        .map((t) => check(db.from(t).select("*")))
        .concat(check(db.rpc("contacts")), check(db.rpc("feed"))),
    );
    return {
      donors: [...donors.map((d) => ({ ...profile[0], ...d })), ...contacts],
      requests: [...requests, ...feed],
      responses,
      notifications,
      history,
    };
  },
  async save(type, x, user) {
    if (type === "profile") {
      let { phone, full_name, ...d } = x;
      await check(
        db
          .from("profiles")
          .upsert({
            id: user.id,
            phone,
            full_name,
            city: d.city,
            role: "donor",
          }),
      );
      return check(
        db
          .from("donors")
          .upsert({ ...d, user_id: user.id }, { onConflict: "user_id" }),
      );
    }
    if (type === "create")
      return (
        await check(
          db
            .from("blood_requests")
            .insert({ ...x, requester_id: user.id })
            .select()
            .single(),
        )
      ).id;
    if (type === "respond") return check(db.from("donor_responses").insert(x));
    if (type === "close")
      return check(
        db.rpc("finish", {
          rid: x.request_id,
          outcome: x.status,
          confirmed: x.confirmed,
        }),
      );
    if (type === "read")
      return check(
        db
          .from("notifications")
          .update({ is_read: true })
          .eq("user_id", user.id),
      );
  },
};
