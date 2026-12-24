/**
 * What one user is allowed to see about another.
 *
 * Anything that describes a user to somebody else (leaderboard avatars,
 * stats cards, observation history) should be built from these two exports
 * instead of spreading a User document into the response: `profile` also
 * holds location, zipcode and phone, and the document itself holds the email,
 * roles and password hash. A user's own private fields come from /api/user,
 * which reads the session.
 */

/** Mongoose projection / populate `select` matching toPublicUser(). */
export const PUBLIC_USER_FIELDS = "profile.name";

/**
 * Reduce a User (document, lean object or populated path) to its public
 * fields. Copies an explicit list, so a wider query cannot leak through it.
 */
export function toPublicUser(user) {
  if (!user) return null;
  const name = user.profile?.name;
  return {
    _id: user._id?.toString(),
    profile: name ? { name } : {},
  };
}
