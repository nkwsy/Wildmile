import { NextResponse } from "next/server";
import dbConnect from "lib/db/setup";
import User from "models/User";
import { getSession } from "lib/getSession";
import { roleUtils } from "app/api/admin/update-user-roles/route";

// The response lists other users' email addresses, so a session alone is not
// enough. Allowed: the legacy admin flag, and the roles that update-user-roles
// lets view or manage roles (the people /admin/users is for).
function canListUsers(session) {
  if (session.admin) return true;
  return (session.roles || []).some((role) =>
    Object.hasOwn(roleUtils.ROLE_HIERARCHY, role)
  );
}

export async function GET(request) {
  try {
    await dbConnect();
    const session = await getSession();

    if (!session) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    if (!canListUsers(session)) {
      return NextResponse.json(
        { message: "You don't have permission to view users" },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const searchTerm = searchParams.get("searchTerm");
    const hasRoles = searchParams.get("hasRoles");

    let query = {};

    if (searchTerm) {
      query = {
        $or: [
          { email: { $regex: searchTerm, $options: "i" } },
          { "profile.name": { $regex: searchTerm, $options: "i" } },
        ],
      };
    } else if (hasRoles) {
      // Find users that have at least one role
      query = {
        roles: { $exists: true, $ne: [] },
      };
    }

    const users = await User.find(query)
      .select("email profile.name roles")
      .sort({ "profile.name": 1, email: 1 });

    return NextResponse.json(users);
  } catch (error) {
    console.error("Error finding users:", error);
    return NextResponse.json(
      { message: error.message || "Failed to find users" },
      { status: 500 }
    );
  }
}
