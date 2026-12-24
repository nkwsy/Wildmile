import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { getSession } from "lib/getSession";

/**
 * Access rules shared by API route handlers and server actions.
 *
 * Signing up is open to anyone, so "has a session" only proves somebody made
 * an account. Anything that changes shared data or starts an expensive job
 * should name the roles allowed to do it.
 *
 * The legacy `admin` flag on a user passes every role check, the same way the
 * existing admin routes treat it.
 */

// Camera-trap management tools: cameras, deployment locations, deployments and
// assigning images to deployments.
export const CAMERA_MANAGER_ROLES = [
  "CameraManager",
  "CameraAdmin",
  "Admin",
  "SuperAdmin",
];

// Site-wide jobs and admin-only tools (S3 sync, recalculating every user's
// stats, upload URLs). Same set the admin pages use.
export const CAMERA_ADMIN_ROLES = ["CameraAdmin", "Admin", "SuperAdmin"];

// Anyone holding a staff role may look up accounts on the role-management page.
export const STAFF_ROLES = [
  "SuperAdmin",
  "Admin",
  "CameraAdmin",
  "PlantAdmin",
  "CameraManager",
  "PlantManager",
];

export function hasAnyRole(user, allowedRoles) {
  if (!user) return false;
  if (user.admin === true) return true;
  const roles = Array.from(user.roles || []);
  return roles.some((role) => allowedRoles.includes(role));
}

/**
 * Checks the caller without building a response. Use this in server actions,
 * which report failure through their return value.
 *
 * Returns { ok: true, session } or { ok: false, status, message }.
 */
export async function authorize(allowedRoles) {
  const session = await getSession();
  if (!session) {
    return { ok: false, status: 401, message: "Unauthorized" };
  }
  if (!hasAnyRole(session, allowedRoles)) {
    return {
      ok: false,
      status: 403,
      message: "Your account does not have permission to do this",
    };
  }
  return { ok: true, session };
}

function denied({ status, message }) {
  // Callers in the UI read either `message` or `error`, so send both.
  return NextResponse.json({ message, error: message }, { status });
}

/**
 * Route-handler guards. Each returns { session } when the caller is allowed,
 * or { response } holding the 401 (no session) or 403 (signed in, wrong role)
 * to return:
 *
 *   const { session, response } = await requireRole(CAMERA_MANAGER_ROLES);
 *   if (response) return response;
 */
export async function requireRole(allowedRoles) {
  const result = await authorize(allowedRoles);
  return result.ok ? { session: result.session } : { response: denied(result) };
}

export const requireCameraManager = () => requireRole(CAMERA_MANAGER_ROLES);

// Scheduled callers cannot hold a session cookie. If CRON_SECRET is set, a
// request carrying "Authorization: Bearer <CRON_SECRET>" is accepted instead
// (this is the header Vercel sends to scheduled routes). With CRON_SECRET
// unset this path is closed.
async function hasJobSecret() {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const provided = Buffer.from((await headers()).get("authorization") || "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return (
    provided.length === expected.length && timingSafeEqual(provided, expected)
  );
}

/**
 * For jobs that are run either by a person with the right role or by a
 * scheduler holding the shared secret. Same return shape as authorize(), with
 * session undefined when the secret was used.
 */
export async function authorizeJob(allowedRoles) {
  if (await hasJobSecret()) return { ok: true };
  return authorize(allowedRoles);
}

export async function requireRoleOrJobSecret(allowedRoles) {
  const result = await authorizeJob(allowedRoles);
  return result.ok ? { session: result.session } : { response: denied(result) };
}
