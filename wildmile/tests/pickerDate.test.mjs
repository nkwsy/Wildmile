// Run with `npm test`, which repeats these tests with the clock set to Chicago and to UTC.
import test from "node:test";
import assert from "node:assert/strict";
import { parseTypedDate, pickerDate } from "../lib/pickerDate.js";

// Midnight on the clock of the browser, as an hour in UTC. Chicago is 6 hours behind
// UTC in winter and 5 in summer.
const CHICAGO = process.env.TZ === "America/Chicago";
const WINTER_MIDNIGHT = CHICAGO ? "06" : "00";
const SUMMER_MIDNIGHT = CHICAGO ? "05" : "00";
const iso = (value, previous) => pickerDate(value, previous).toISOString();

test("a picked day is midnight on that day, in winter and in summer", () => {
  assert.equal(iso("2026-01-15"), `2026-01-15T${WINTER_MIDNIGHT}:00:00.000Z`);
  assert.equal(iso("2026-07-15"), `2026-07-15T${SUMMER_MIDNIGHT}:00:00.000Z`);
});

test("a picked day and time is that local time", () => {
  assert.equal(iso("2026-01-15 09:05:00"), CHICAGO ? "2026-01-15T15:05:00.000Z" : "2026-01-15T09:05:00.000Z");
  assert.equal(iso("2026-07-15 17:45:00"), CHICAGO ? "2026-07-15T22:45:00.000Z" : "2026-07-15T17:45:00.000Z");
});

test("a value with its own time zone keeps its exact moment", () => {
  assert.equal(iso("2026-05-01T17:33:21.123Z"), "2026-05-01T17:33:21.123Z");
});

test("the days around a clock change start at midnight", () => {
  assert.equal(iso("2026-03-08"), `2026-03-08T${WINTER_MIDNIGHT}:00:00.000Z`);
  assert.equal(iso("2026-03-09"), `2026-03-09T${SUMMER_MIDNIGHT}:00:00.000Z`);
  assert.equal(iso("2026-11-01"), `2026-11-01T${SUMMER_MIDNIGHT}:00:00.000Z`);
  assert.equal(iso("2026-11-02"), `2026-11-02T${WINTER_MIDNIGHT}:00:00.000Z`);
});

test("a cleared or missing value is null, not today", () => {
  assert.equal(pickerDate(null), null);
  assert.equal(pickerDate(undefined), null);
  assert.equal(pickerDate(""), null);
});

test("a Date is passed through as the same object", () => {
  const date = new Date("2026-05-01T17:33:21.123Z");
  assert.equal(pickerDate(date), date);
});

test("a newly picked day keeps the time of the date it replaces", () => {
  // 12:33:21.123 PM in Chicago, across the change from summer to winter time
  const previous = new Date("2026-05-01T17:33:21.123Z");
  const winter = CHICAGO ? "18:33:21.123Z" : "17:33:21.123Z";
  assert.equal(iso("2026-01-15", previous), `2026-01-15T${winter}`);
  assert.equal(iso("2026-07-15", previous), "2026-07-15T17:33:21.123Z");
  // DateTimePicker sends a time too, but without the seconds
  assert.equal(iso("2026-01-15 12:33:00", previous), `2026-01-15T${winter}`);
});

test("keeping the time leaves the replaced date alone", () => {
  const previous = new Date("2026-05-01T17:33:21.123Z");
  pickerDate("2026-01-15", previous);
  assert.equal(previous.toISOString(), "2026-05-01T17:33:21.123Z");
});

test("without a date to replace, or with a Date as value, no time is copied", () => {
  const typed = new Date("2026-07-15T05:00:00.000Z");
  assert.equal(iso("2026-01-15", null), `2026-01-15T${WINTER_MIDNIGHT}:00:00.000Z`);
  assert.equal(iso("2026-01-15", ""), `2026-01-15T${WINTER_MIDNIGHT}:00:00.000Z`);
  assert.equal(pickerDate(typed, new Date("2026-05-01T17:33:21.123Z")), typed);
  assert.equal(pickerDate(null, new Date("2026-05-01T17:33:21.123Z")), null);
});

test("a time that the clock change skips moves an hour ahead", { skip: !CHICAGO }, () => {
  assert.equal(iso("2026-03-08", new Date("2026-05-01T07:30:00.000Z")), "2026-03-08T08:30:00.000Z");
});

test("a typed date keeps the time that was typed, or is midnight", () => {
  assert.equal(parseTypedDate("January 15, 2026").toISOString(), `2026-01-15T${WINTER_MIDNIGHT}:00:00.000Z`);
  assert.equal(parseTypedDate("7/15/2026").toISOString(), `2026-07-15T${SUMMER_MIDNIGHT}:00:00.000Z`);
  assert.equal(parseTypedDate("2026-07-15").toISOString(), `2026-07-15T${SUMMER_MIDNIGHT}:00:00.000Z`);
  assert.equal(
    parseTypedDate("July 15, 2026 3:20 PM").toISOString(),
    CHICAGO ? "2026-07-15T20:20:00.000Z" : "2026-07-15T15:20:00.000Z"
  );
});

test("typed text that is not a date is null", () => {
  assert.equal(parseTypedDate("not a date"), null);
  assert.equal(parseTypedDate(""), null);
});
