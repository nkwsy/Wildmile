import { NextResponse } from "next/server";
import { getSession } from "lib/getSession";
import { isAdmin } from "lib/userAccess";

// Anyone can call a server action or an API route directly, also when the page
// doesn't show the button. So everything that changes data has to check here.

// For server actions: these throw, so nothing after them runs.
export async function requireLogin() {
  const user = await getSession();
  if (!user) throw new Error("Log in to make changes");
  return user;
}

export async function requireAdmin(areaRole) {
  const user = await requireLogin();
  if (!isAdmin(user, areaRole)) throw new Error("Only admins can do this");
  return user;
}

// For API routes: the response to send back, or null when the user may go on.
export async function denyUnlessLoggedIn() {
  const user = await getSession();
  if (user) return null;
  const error = "Log in to make changes";
  return NextResponse.json({ error, message: error }, { status: 401 });
}

export async function denyUnlessAdmin(areaRole) {
  const user = await getSession();
  if (isAdmin(user, areaRole)) return null;
  const error = user ? "Only admins can do this" : "Log in to make changes";
  return NextResponse.json(
    { error, message: error },
    { status: user ? 403 : 401 }
  );
}
