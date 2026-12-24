"use server";

import { revalidateTag } from "next/cache";
import dbConnect from "lib/db/setup";
import { authorizeOwnerOr, CAMERA_ADMIN_ROLES } from "lib/apiAuth";

import User from "models/User";
import UserProgress from "models/users/UserProgress";
import Observation from "models/cameratrap/Observation";
import TrashLog from "models/Trash";
import IndividualTrashItem from "models/IndividualTrashItem";
import TrashItem from "models/TrashItem";
import Achievement from "models/users/Achievement";

// Lightweight read-only function — reads previously computed stats without recalculating
export async function getUserStats(userId) {
  if (!userId) return null;
  await dbConnect();

  try {
    const [user, progress] = await Promise.all([
      User.findById(userId, "profile roles").lean(),
      UserProgress.findOne({ user: userId }).populate([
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
      ]),
    ]);

    if (!user || !progress) return null;

    const rankAchievements = progress.achievements
      .filter(
        (a) => a.achievement?.type === "RANK" && a.progress === 100 && a.earnedAt
      )
      .sort((a, b) => b.achievement.level - a.achievement.level);

    const avatar =
      rankAchievements.length > 0
        ? rankAchievements[0].achievement.badge
        : "💩";

    const formattedDomainRanks = {};
    progress.domainRanks?.forEach((value, domain) => {
      formattedDomainRanks[domain] = {
        points: value.points || 0,
        currentRank: value.currentRank
          ? {
              id: value.currentRank._id,
              name: value.currentRank.name,
              description: value.currentRank.description,
              icon: value.currentRank.icon,
              badge: value.currentRank.badge,
              level: value.currentRank.level,
              type: value.currentRank.type,
              domain: value.currentRank.domain,
              points: value.currentRank.points,
            }
          : null,
      };
    });

    return {
      user: {
        ...user,
        avatar,
      },
      stats: progress.stats,
      streaks: progress.streaks,
      achievements: progress.achievements
        .filter((a) => a.achievement)
        .map((a) => ({
          id: a.achievement._id,
          name: a.achievement.name,
          description: a.achievement.description,
          icon: a.achievement.icon,
          badge: a.achievement.badge,
          level: a.achievement.level,
          type: a.achievement.type,
          domain: a.achievement.domain,
          points: a.achievement.points,
          progress: a.progress,
          earnedAt: a.earnedAt,
          criteria: a.achievement.criteria,
        })),
      totalPoints: progress.totalPoints,
      level: progress.level,
      domainRanks: formattedDomainRanks,
      lastActive:
        progress.stats?.lastActive ||
        (progress.streaks?.lastLoginDate
          ? new Date(progress.streaks.lastLoginDate)
          : null),
    };
  } catch (error) {
    console.error("Error fetching user stats:", error);
    return null;
  }
}

// Function to update a single user's stats
async function updateUserStats(userId) {
  await dbConnect();

  try {
    const user = await User.findById(userId);
    if (!user) {
      throw new Error(`User not found with ID: ${userId}`);
    }

    const [observations, trashLogResult, trashItemsAggregation] =
      await Promise.all([
        Observation.find({ creator: user._id }).sort({ createdAt: 1 }).lean(),
        TrashLog.aggregate([
          { $match: { creator: user._id, deleted: false } },
          {
            $group: {
              _id: null,
              cleanupEvents: { $sum: 1 },
              weightCollected: { $sum: "$weight" },
              totalVolunteers: { $sum: "$numOfParticipants" },
              sitesMonitored: { $addToSet: "$site" },
              totalHours: {
                $sum: {
                  $divide: [{ $subtract: ["$timeEnd", "$timeStart"] }, 3600000],
                },
              },
            },
          },
        ]),
        IndividualTrashItem.aggregate([
          { $match: { creator: user._id } },
          {
            $lookup: {
              from: "trashitems",
              localField: "itemId",
              foreignField: "_id",
              as: "itemDetails",
            },
          },
          { $unwind: "$itemDetails" },
          {
            $group: {
              _id: null,
              itemsLogged: { $sum: "$quantity" },
              uniqueMaterials: { $addToSet: "$itemDetails.material" },
              uniqueCategories: { $addToSet: "$itemDetails.catagory" },
              locationsMonitored: {
                $addToSet: {
                  $cond: [
                    { $ifNull: ["$location", false] },
                    {
                      $concat: [
                        "$location.coordinates.0",
                        ",",
                        "$location.coordinates.1",
                      ],
                    },
                    null,
                  ],
                },
              },
            },
          },
        ]),
      ]);

    const [trashLogStats] = trashLogResult;

    let currentStreak = 0;
    let longestStreak = 0;
    let lastLoginDate = null;

    if (observations.length > 0) {
      const observationDates = observations.map((obs) =>
        new Date(obs.createdAt).toLocaleDateString(),
      );
      const uniqueDates = [...new Set(observationDates)];
      uniqueDates.sort();

      currentStreak = 1;
      let tempStreak = 1;

      for (let i = 1; i < uniqueDates.length; i++) {
        const prevDate = new Date(uniqueDates[i - 1]);
        const currDate = new Date(uniqueDates[i]);
        const dayDiff = Math.floor(
          (currDate - prevDate) / (1000 * 60 * 60 * 24),
        );

        if (dayDiff === 1) {
          tempStreak++;
          currentStreak = tempStreak;
          longestStreak = Math.max(longestStreak, currentStreak);
        } else {
          tempStreak = 1;
          currentStreak = 1;
        }
      }

      const lastDate = new Date(uniqueDates[uniqueDates.length - 1]);
      const today = new Date();
      const daysSinceLastObservation = Math.floor(
        (today - lastDate) / (1000 * 60 * 60 * 24),
      );

      if (daysSinceLastObservation > 1) {
        currentStreak = 0;
      }

      lastLoginDate = new Date(uniqueDates[uniqueDates.length - 1]);
    }

    const stats = {
      imagesReviewed: 0,
      animalsObserved: 0,
      uniqueSpecies: new Set(),
      blanksLogged: 0,
      deploymentsReviewed: new Set(),
      speciesConsensus: 0,
      expertVerified: 0,
      itemsLogged: 0,
      uniqueMaterials: new Set(),
      uniqueCategories: new Set(),
      cleanupEvents: 0,
      weightCollected: 0,
      locationsMonitored: new Set(),
      dataQualityScore: 0,
      totalVolunteers: 0,
      totalHours: 0,
      avgItemsPerCleanup: 0,
      sitesMonitored: new Set(),
    };

    const uniqueMediaIds = new Set(observations.map((obs) => obs.mediaId));
    stats.imagesReviewed = uniqueMediaIds.size;

    const animalObservations = observations.filter(
      (obs) => obs.observationType === "animal",
    );
    stats.animalsObserved = animalObservations.reduce(
      (sum, obs) => sum + (obs.count || 1),
      0,
    );

    stats.blanksLogged = observations.filter(
      (obs) => obs.observationType === "blank",
    ).length;

    stats.uniqueSpecies = new Set(
      animalObservations
        .map((obs) => obs.scientificName)
        .filter((name) => name && name.trim() !== ""),
    );

    stats.deploymentsReviewed = new Set(
      observations.map((obs) => obs.deployment).filter(Boolean),
    );

    stats.speciesConsensus = observations.filter(
      (obs) => obs.consensusReached,
    ).length;

    stats.expertVerified = observations.filter(
      (obs) => obs.expertVerified,
    ).length;

    // Update stats from trash log aggregation
    if (trashLogStats) {
      stats.cleanupEvents = trashLogStats.cleanupEvents;
      stats.weightCollected = trashLogStats.weightCollected || 0;
      stats.totalVolunteers = trashLogStats.totalVolunteers || 0;
      stats.totalHours = Math.round(trashLogStats.totalHours || 0);
      stats.sitesMonitored = new Set(
        trashLogStats.sitesMonitored.filter(Boolean),
      );
    }

    // Update stats from individual trash items
    if (trashItemsAggregation.length > 0) {
      const trashItemStats = trashItemsAggregation[0];
      stats.itemsLogged = trashItemStats.itemsLogged || 0;
      stats.uniqueMaterials = new Set(
        trashItemStats.uniqueMaterials.filter(Boolean),
      );
      stats.uniqueCategories = new Set(
        trashItemStats.uniqueCategories.filter(Boolean),
      );
      stats.locationsMonitored = new Set(
        trashItemStats.locationsMonitored.filter(Boolean),
      );
    }

    // Calculate averages
    if (stats.cleanupEvents > 0) {
      stats.avgItemsPerCleanup = Math.round(
        stats.itemsLogged / stats.cleanupEvents,
      );
    }

    // Convert Sets to counts
    stats.uniqueSpecies = stats.uniqueSpecies.size;
    stats.deploymentsReviewed = stats.deploymentsReviewed.size;
    stats.uniqueMaterials = stats.uniqueMaterials.size;
    stats.uniqueCategories = stats.uniqueCategories.size;
    stats.locationsMonitored = stats.locationsMonitored.size;
    stats.sitesMonitored = stats.sitesMonitored.size;

    // Update user progress
    let progress = await UserProgress.findOne({ user: user._id });
    if (!progress) {
      progress = new UserProgress({ user: user._id });
    }

    // Update streaks
    progress.streaks = {
      current: currentStreak,
      longest: Math.max(longestStreak, progress.streaks?.longest || 0),
      lastLoginDate: lastLoginDate,
    };

    // Update stats
    Object.assign(progress.stats, stats);

    // Check achievements (which now handles points calculation)

    await progress.checkAchievements();
    // Save progress
    await progress.save();

    // Return populated data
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
    ]);

    // Transform domain ranks to include populated data
    const formattedDomainRanks = {};
    progress.domainRanks.forEach((value, domain) => {
      formattedDomainRanks[domain] = {
        points: value.points || 0,
        currentRank: value.currentRank
          ? {
              id: value.currentRank._id,
              name: value.currentRank.name,
              description: value.currentRank.description,
              icon: value.currentRank.icon,
              badge: value.currentRank.badge,
              level: value.currentRank.level,
              type: value.currentRank.type,
              domain: value.currentRank.domain,
              points: value.currentRank.points,
            }
          : null,
      };
    });

    // Get highest rank achievement for avatar
    const highestRank = Object.values(formattedDomainRanks)
      .map((domain) => domain.currentRank)
      .filter(Boolean)
      .sort((a, b) => b.level - a.level)[0];

    return {
      user: {
        ...user.toObject(),
        avatar: highestRank?.badge || "💩",
      },
      stats: progress.stats,
      streaks: progress.streaks,
      achievements: progress.achievements.map((a) => ({
        id: a.achievement._id,
        name: a.achievement.name,
        description: a.achievement.description,
        icon: a.achievement.icon,
        badge: a.achievement.badge,
        level: a.achievement.level,
        type: a.achievement.type,
        domain: a.achievement.domain,
        points: a.achievement.points,
        progress: a.progress,
        earnedAt: a.earnedAt,
        criteria: a.achievement.criteria,
      })),
      totalPoints: progress.totalPoints,
      level: progress.level,
      domainRanks: formattedDomainRanks,
      lastActive:
        progress.stats.lastActive ||
        (progress.streaks.lastLoginDate
          ? new Date(progress.streaks.lastLoginDate)
          : null),
    };
  } catch (error) {
    console.error(`Error updating stats for user ${userId}:`, error);
    throw error;
  }
}

// Function to update all users' stats
async function updateAllUserStats() {
  try {
    const users = await User.find({});
    const results = [];

    for (const user of users) {
      try {
        const progress = await updateUserStats(user._id);
        results.push({ userId: user._id, success: true, progress });
      } catch (error) {
        results.push({
          userId: user._id,
          success: false,
          error: error.message,
        });
      }
    }

    console.log("Successfully processed all users");
    return results;
  } catch (error) {
    console.error("Error updating all user stats:", error);
    throw error;
  }
}

// Allow running directly from command line
// if (require.main === module) {
//   const userId = process.argv[2];
//   if (userId) {
//     updateUserStats(userId)
//       .then(() => process.exit(0))
//       .catch((error) => {
//         console.error(error);
//         process.exit(1);
//       });
//   } else {
//     updateAllUserStats()
//       .then(() => process.exit(0))
//       .catch((error) => {
//         console.error(error);
//         process.exit(1);
//       });
//   }
// }

// updateUserStats and updateAllUserStats are not exported: every export of
// this "use server" file is callable as a server action, and nothing imports
// them from here. The scheduled recalculation uses lib/db/updateAllUserStats.

export async function updateUserProgress(userId, stats) {
  // People refresh their own progress; an admin may refresh anyone's.
  const auth = await authorizeOwnerOr(userId, CAMERA_ADMIN_ROLES);
  if (!auth.ok) return { success: false, error: auth.message };

  await dbConnect();

  try {
    let progress = await UserProgress.findOne({ user: userId }).populate({
      path: "achievements.achievement",
      select: "name description icon badge points",
    });

    if (!progress) {
      progress = new UserProgress({ user: userId });
    }

    // Store previous achievements for comparison
    const previousAchievements = progress.achievements
      .filter((a) => a.earnedAt)
      .map((a) => a.achievement._id.toString());

    // Update stats and check achievements
    await updateUserStats(userId);
    await progress.updateStreak();
    await progress.checkAchievements();
    await progress.save();

    // Get newly earned achievements
    const newlyEarnedAchievements = progress.achievements
      .filter(
        (a) =>
          a.earnedAt &&
          !previousAchievements.includes(a.achievement._id.toString()),
      )
      .map((a) => ({
        id: a.achievement._id,
        name: a.achievement.name,
        description: a.achievement.description,
        icon: a.achievement.icon,
        badge: a.achievement.badge,
        points: a.achievement.points,
        earnedAt: a.earnedAt,
      }));

    // Revalidate relevant cache tags
    revalidateTag("user-progress");
    revalidateTag("achievements");

    return { success: true, newAchievements: newlyEarnedAchievements };
  } catch (error) {
    console.error("Error updating progress:", error);
    return { success: false, error: "Failed to update progress" };
  }
}
