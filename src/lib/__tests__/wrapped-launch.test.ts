/**
 * The Wrapped launch note: one personal email from Mojeeb per builder with a
 * profile, skipping everyone who said no to outship email.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { sendWrappedLaunchEmails } from "../email/wrapped-launch";
import { d1, fakeEmail, migratedDb } from "./sqlite-d1";

function setup() {
  const db = migratedDb();
  let n = 0;
  const builder = (fields: { login?: string; email?: string | null; claimed?: boolean; shipmarkEmails?: number } = {}) => {
    n += 1;
    const id = `b${n}`;
    db.prepare(
      `INSERT INTO "Builder" ("id", "githubId", "githubLogin", "name", "email", "claimedAt", "shipmarkEmailsEnabled", "updatedAt")
       VALUES (?1, ?2, ?3, 'Ada Lovelace', ?4, ?5, ?6, CURRENT_TIMESTAMP)`,
    ).run(id, n, fields.login ?? `Builder${n}`, fields.email === undefined ? `b${n}@example.com` : fields.email,
      fields.claimed === false ? null : `2026-11-0${n}T00:00:00.000Z`, fields.shipmarkEmails ?? 1);
    return id;
  };
  return { db, builder };
}

test("sends once per builder, from Mojeeb, with their own wrap link and a post for X", async () => {
  const { db, builder } = setup();
  builder({ login: "MojeebDev" });
  const { binding, sent } = fakeEmail();
  assert.deepEqual(await sendWrappedLaunchEmails(d1(db), binding), { sent: 1, failed: 0 });
  assert.equal(sent[0].from, "mojeeb@mail.outship.dev");
  assert.equal(sent[0].replyTo, "mojeeb@mail.outship.dev");
  assert.match(sent[0].text, /^hey Ada,/);
  assert.match(sent[0].text, /see your 2026 wrapped: https:\/\/wrapped\.outship\.dev\/@mojeebdev\/2026\n/);
  assert.match(sent[0].text, /x\.com\/intent\/post\?text=.*%40outshipdev.*&url=https%3A%2F%2Fwrapped\.outship\.dev%2F%40mojeebdev%2F2026/);
  assert.match(sent[0].text, /best salute to a resilient builder,\n\nMojeeb\noutship, BlindspotLab Limited/);
  assert.deepEqual(await sendWrappedLaunchEmails(d1(db), fakeEmail().binding), { sent: 0, failed: 0 });
});

test("skips unclaimed builders, missing emails, and anyone who opted out of outship email", async () => {
  const { db, builder } = setup();
  builder({ claimed: false });
  builder({ email: null });
  builder({ shipmarkEmails: 0 });
  builder({ email: "gone@example.com" });
  builder({ email: "never@example.com" });
  db.prepare(`INSERT INTO "Subscriber" ("id", "email", "unsubscribedAt") VALUES ('s1', 'GONE@example.com', CURRENT_TIMESTAMP)`).run();
  db.prepare(`INSERT INTO "Invite" ("id", "inviterId", "email", "token", "optedOutAt") VALUES ('i1', 'b1', 'never@example.com', 't', CURRENT_TIMESTAMP)`).run();
  const ok = builder();
  const { binding, sent } = fakeEmail();
  assert.deepEqual(await sendWrappedLaunchEmails(d1(db), binding), { sent: 1, failed: 0 });
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, `${ok}@example.com`);
});

test("a stop code releases the claim so the next run retries", async () => {
  const { db, builder } = setup();
  builder();
  const { binding } = fakeEmail("E_RATE_LIMIT_EXCEEDED");
  assert.deepEqual(await sendWrappedLaunchEmails(d1(db), binding), { sent: 0, failed: 0, stoppedOn: "E_RATE_LIMIT_EXCEEDED" });
  const retry = fakeEmail();
  assert.deepEqual(await sendWrappedLaunchEmails(d1(db), retry.binding), { sent: 1, failed: 0 });
});
