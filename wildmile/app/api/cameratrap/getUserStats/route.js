import { NextResponse } from "next/server";
import dbConnect from "lib/db/setup";
import User from "models/User";
import UserProgress from "models/users/UserProgress";
// import { updateUserStats } from "lib/db/updateUserStats";

// Update single user
export async function GET(request) {
  await dbConnect();

  const { searchParams } = new URL(request.url);
  const userId = searchParams.get("userId");

  if (!userId) {
    return NextResponse.json({ error: "User ID is required" }, { status: 400 });
  }

  try {
    // Update user stats
    // await updateUserStats(userId);
    // console.log(progress);

    // Get user info
    // const user = await User.findById(userId, "profile roles");
    let progress = await UserProgress.findOne({ user: userId });
    if (!progress) {
      // Users who have not recorded any activity yet have no progress document
      if (!(await User.exists({ _id: userId }))) {
        return NextResponse.json({ error: "User not found" }, { status: 404 });
      }
      progress = new UserProgress({ user: userId });
    }
    await progress.checkAchievements();
    // await progress.save();
    // Get achievements with populated details
    await progress.populate([
      {
        path: "achievements.achievement",
        model: "Achievement",
        select: "name description icon badge level type domain criteria points",
      },
      {
        path: "domainRanks.$*.currentRank",
        model: "Achievement",
        select: "name description icon badge level type domain criteria points",
      },
      { path: "user", select: "profile avatar" },
    ]);

    // Find the highest level RANK achievement that has been earned
    // Find the highest level RANK achievement that has been earned
    const rankAchievements = progress.achievements
      .filter(
        (a) =>
          a.achievement.type === "RANK" && a.progress === 100 && a.earnedAt,
      )
      .sort((a, b) => b.achievement.level - a.achievement.level);

    // Get the avatar from the highest rank achievement or use poop emoji
    const avatar =
      rankAchievements.length > 0
        ? rankAchievements[0].achievement.badge
        : "💩";

    // Format achievements for response
    const achievements = progress.achievements.map((achievement) => ({
      id: achievement.achievement._id,
      name: achievement.achievement.name,
      description: achievement.achievement.description,
      icon: achievement.achievement.icon,
      badge: achievement.achievement.badge,
      level: achievement.achievement.level,
      type: achievement.achievement.type,
      domain: achievement.achievement.domain,
      points: achievement.achievement.points,
      progress: achievement.progress,
      earnedAt: achievement.earnedAt,
      criteria: achievement.achievement.criteria,
    }));

    // The per-user totals (images reviewed, animals, blanks, species) are
    // kept up to date on the progress document, so they are returned from
    // there rather than recounted from every observation on each request.
    const stats = {
      ...progress.toObject(),
      user: {
        ...progress.user.toObject(),
        avatar,
      },
    };
    return NextResponse.json(stats);
  } catch (error) {
    console.error("Error fetching user stats:", error);
    return NextResponse.json(
      { error: "Failed to fetch user statistics" },
      { status: 500 },
    );
  }
}
