/**
 * Role lists and the role test.
 *
 * This file has no server-only imports, so the server checks in lib/apiAuth.js
 * and the client components that decide whether to show an edit control can
 * share one definition of who may do what. Hiding a control is a convenience
 * only: the server action or route behind it must make the same check.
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

// The plant catalogue and planting projects: plant species and their images,
// projects, sections, modules, the plants placed in them, planting templates.
export const PLANT_MANAGER_ROLES = [
  "PlantManager",
  "PlantAdmin",
  "Admin",
  "SuperAdmin",
];

// Site administrators. Besides admin-only tools, they may change records that
// belong to someone else, such as another person's trash log.
export const ADMIN_ROLES = ["Admin", "SuperAdmin"];

// Macroinvertebrate sampling is not in use yet, so only administrators can
// write to it. Widen this list when the feature opens to volunteers.
export const MACRO_ROLES = ADMIN_ROLES;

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
 * For records that belong to whoever created them. The creator may change
 * their own record; anyone holding one of `allowedRoles` may change any.
 */
export function ownsOrHasRole(user, ownerId, allowedRoles) {
  if (!user) return false;
  if (ownerId && user._id && String(ownerId) === String(user._id)) return true;
  return hasAnyRole(user, allowedRoles);
}
