import assert from "node:assert/strict";
import { test } from "node:test";
import { isAdmin } from "../lib/userAccess.js";

test("signed out people and plain accounts are not admins", () => {
  assert.equal(isAdmin(null, "PlantAdmin"), false);
  assert.equal(isAdmin({}, "PlantAdmin"), false);
  assert.equal(isAdmin({ admin: false, roles: ["User", "Ranger"] }), false);
});

test("full admins are admins everywhere", () => {
  assert.equal(isAdmin({ admin: true }), true);
  assert.equal(isAdmin({ roles: ["Admin"] }, "PlantAdmin"), true);
  assert.equal(isAdmin({ roles: ["SuperAdmin"] }), true);
});

test("an area admin is only an admin in that area", () => {
  const user = { admin: false, roles: ["CameraAdmin"] };
  assert.equal(isAdmin(user, "CameraAdmin"), true);
  assert.equal(isAdmin(user, "PlantAdmin"), false);
  assert.equal(isAdmin(user), false);
});
