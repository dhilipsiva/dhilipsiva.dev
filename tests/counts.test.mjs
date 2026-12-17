import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {DatabaseSync} from "node:sqlite";
import worker from "../counters/worker.mjs";

const db = new DatabaseSync(":memory:");
db.exec(readFileSync(new URL("../counters/schema.sql", import.meta.url), "utf8"));
const DB = { prepare: sql => ({bind: (...args) => ({run: () => db.prepare(sql).run(...args)})}) };
const origin = "https://dhilipsiva.dev";
const url = origin + "/_counts";
const post = (data, from = origin, to = url) => {
  const body = JSON.stringify(data);
  return worker.fetch(new Request(to, {method:"POST", body, headers:{
    origin:from, "content-type":"application/json", "content-length":String(Buffer.byteLength(body))
  }}), {DB});
};

test("accept only same-site, enumerated events and valid cohort offsets", async () => {
  const active = {event:"active", age:0};
  assert.equal((await worker.fetch(new Request(url), {DB})).status, 405);
  assert.equal((await post(active, "https://other.example")).status, 403);
  assert.equal((await post(active, origin, url + "?query=test")).status, 404);
  for (const data of [{...active, path:"/x"}, {...active, query:"x"}, {event:"raw", age:0},
    {event:"active", age:1}, {event:"return", age:0}, {event:"return", age:8},
    {event:"return", age:2.3}, {event:"return", age:"1"}, null]) {
    assert.equal((await post(data)).status, 400);
  }
  assert.equal(db.prepare("SELECT count(*) AS n FROM counts").get().n, 0);
});

test("daily counters aggregate and credit a return to its first day", async () => {
  for (const event of ["active", "active", "return"]) {
    assert.equal((await post({event, age:event === "return" ? 7 : 0})).status, 204);
  }
  const rows = db.prepare("SELECT * FROM counts ORDER BY day").all();
  assert.equal(rows.length, 2);
  assert.equal(rows[0].day, new Date(Date.now() - 7 * 86400000).toISOString().slice(0,10));
  assert.equal(rows[0].event, "return");
  assert.equal(rows[1].total, 2);
});
