import { NextResponse } from "next/server";
import { getAllUsers } from "lib/db/user";
import { getSession } from "lib/getSession";
import dbConnect from "lib/db/setup";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await dbConnect();
    const start = Date.now();
    const user = await getSession();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // The list holds every account's email and profile. Sign-up is open, so
    // being signed in is not enough to read it.
    const roles = user.roles || [];
    if (
      !user.admin &&
      !roles.includes("Admin") &&
      !roles.includes("SuperAdmin")
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const users = await getAllUsers();
    const end = Date.now();
    console.log(`Request took ${end - start}ms`);

    return NextResponse.json({ users });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
