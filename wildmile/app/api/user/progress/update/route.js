import { NextResponse } from "next/server";
import dbConnect from "lib/db/setup";
import { updateUserProgress } from "app/actions/UserActions";
import { getSession } from "lib/getSession";
import { headers } from "next/headers";

export async function GET(request) {
  await dbConnect();

  const session = await getSession({ headers });

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session._id;
  const stats = await updateUserProgress(userId);

  return NextResponse.json({ stats });
}
