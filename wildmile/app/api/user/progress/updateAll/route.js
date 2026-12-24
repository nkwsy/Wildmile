import updateAllUserStats from "lib/db/updateAllUserStats";
import { NextResponse } from "next/server";
import { requireRoleOrJobSecret, CAMERA_ADMIN_ROLES } from "lib/apiAuth";

export async function GET(request) {
  const { response } = await requireRoleOrJobSecret(CAMERA_ADMIN_ROLES);
  if (response) return response;

  try {
    await updateAllUserStats();
    return NextResponse.json({ message: "Stats updated successfully" });
  } catch (error) {
    console.error("Error updating stats:", error);
    return NextResponse.json(
      { error: "Failed to update stats" },
      { status: 500 }
    );
  }
}
