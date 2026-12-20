import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const pg = new PGlite();
const patient = "11111111-1111-1111-1111-111111111111",
  donor = "22222222-2222-2222-2222-222222222222";
const as = (id) => "set request.uid='" + id + "';";
const count = async (table) =>
  (await pg.query("select * from " + table)).rows.length;
try {
  await pg.exec(
    "create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql as $$select current_setting('request.uid')::uuid$$;grant usage on schema auth to authenticated;create publication supabase_realtime;insert into auth.users values('" +
      patient +
      "'),('" +
      donor +
      "');",
  );
  await pg.exec(readFileSync("supabase/schema.sql", "utf8"));
  await pg.exec(
    "set role authenticated;" +
      as(donor) +
      "insert into profiles(id,phone) values(auth.uid(),'0000000000');insert into donors(user_id,age,city,blood_group,latitude,longitude,consent_given,is_available) values(auth.uid(),25,'Guntur','O-',16,80,true,true);" +
      as(patient) +
      "insert into blood_requests(requester_id,patient_name,units_required,blood_group,hospital_name,hospital_address,required_at,latitude,longitude) values(auth.uid(),'AB',2,'O+','Test','Guntur',now()+interval '1 hour',16,80)",
  );
  assert.equal(await count("donors"), 0);
  assert.equal(await count("contacts()"), 0);
  await pg.exec(as(donor));
  assert.equal(await count("blood_requests"), 0);
  assert.equal(await count("feed()"), 1);
  await pg.exec(
    "insert into donor_responses(request_id,donor_id,response_status,contact_sharing_consent) select f.id,d.id,'accepted',true from feed() f,donors d;" +
      as(patient),
  );
  assert.equal(await count("contacts()"), 1);
  await pg.exec(
    "select finish(request_id,'fulfilled',array[donor_id]) from donor_responses",
  );
  assert.equal(await count("contacts()"), 0);
  assert.equal(await count("donations"), 1);
  console.log("Database workflow passed");
} catch (e) {
  console.error(e.message, e.position, e.where);
  process.exitCode = 1;
} finally {
  await pg.close();
}
