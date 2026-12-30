// Roles that can change at least one other role. See ROLE_HIERARCHY in
// app/api/admin/update-user-roles/route.js.
const USER_MANAGER_ROLES = ["SuperAdmin", "Admin", "CameraAdmin", "PlantAdmin"];

// Who may see other people's names, emails and roles.
export function canManageUsers(user) {
  if (!user) return false;
  return (
    Boolean(user.admin) ||
    (user.roles || []).some((role) => USER_MANAGER_ROLES.includes(role))
  );
}

// The fields of a user that are safe to send to that user's own browser.
// Never return a User document directly: it holds the password hash and
// reset token.
export function toClientUser({ email, ranger, admin, profile, roles, _id }) {
  return {
    email,
    ranger: ranger || false,
    admin: admin || false,
    profile,
    roles,
    _id,
  };
}

// Full admins, and the admins of one area, such as "PlantAdmin".
export function isAdmin(user, areaRole) {
  if (!user) return false;
  return (
    Boolean(user.admin) ||
    (user.roles || []).some((role) =>
      ["SuperAdmin", "Admin", areaRole].includes(role)
    )
  );
}
