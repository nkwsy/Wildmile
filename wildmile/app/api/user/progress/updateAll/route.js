import updateAllUserStats from "lib/db/updateAllUserStats";
import { NextResponse } from "next/server";
import { denyUnlessAdmin } from "lib/requireLogin";

export async function GET(request) {
  const denied = await denyUnlessAdmin();
  if (denied) return denied;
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
