import { NextResponse } from "next/server";
import { getAllUsers } from "lib/db/user";
import { requireRole, STAFF_ROLES } from "lib/apiAuth";
import dbConnect from "lib/db/setup";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await dbConnect();
    const start = Date.now();
    // Returns every account's email, flags and profile, so staff only.
    const { response } = await requireRole(STAFF_ROLES);
    if (response) return response;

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
