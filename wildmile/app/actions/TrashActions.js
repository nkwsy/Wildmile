"use server";
import TrashLog from "models/Trash";
import TrashItem from "models/TrashItem";
import IndividualTrashItem from "models/IndividualTrashItem";
import { cleanObject } from "lib/utils";
import { authorizeSignedIn, ownsOrHasRole, ADMIN_ROLES } from "lib/apiAuth";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { uploadFileToS3 } from "lib/s3Upload";
import dbConnect from "lib/db/setup";
import mongoose from "mongoose";

// Trash logs are volunteer data entry, so any signed-in account may start one.
// After that a log, and the item counts in it, may only be changed by whoever
// created it or by an administrator.
const NOT_YOUR_LOG =
  "Only the person who created this trash log, or an administrator, can change it";

function mayChangeLog(session, log) {
  return ownsOrHasRole(session, log.creator, ADMIN_ROLES);
}

// Same return shape as authorize(), for a change to an existing log.
async function authorizeLogChange(logId) {
  const auth = await authorizeSignedIn();
  if (!auth.ok) return auth;

  await dbConnect();
  const log = mongoose.isValidObjectId(logId)
    ? await TrashLog.findById(logId, "creator").lean()
    : null;
  if (!log) return { ok: false, status: 404, message: "Trash log not found" };
  if (!mayChangeLog(auth.session, log)) {
    return { ok: false, status: 403, message: NOT_YOUR_LOG };
  }
  return auth;
}

export async function updateTrashCount(itemId, logId, quantity) {
  const auth = await authorizeLogChange(logId);
  if (!auth.ok) return { success: false, error: auth.message };

  if (quantity < 1) {
    const item = await IndividualTrashItem.findOneAndDelete({
      itemId: itemId,
      logId: logId,
    });
    console.log("Deleted item: ", item);
    return;
  }
  const item = await IndividualTrashItem.findOneAndUpdate(
    { itemId: itemId, logId: logId }, // find a document with these properties
    { quantity: quantity }, // update the count property
    {
      new: true, // return the updated document
      upsert: true, // create a new document if no match is found
    }
  );
  console.log("Updated item: ", item);
  revalidatePath("/trash/log/[id]", "page");
  return item.count;
}

export async function getTrashCount(itemId, logId) {
  const item = await IndividualTrashItem.findOne(
    { itemId: itemId, logId: logId }, // find a document with these properties
    { quantity: 1 } // return only the count property
  );
  console.log("Updated item: ", item);
  return item ? item.quantity : 0;
}

export async function CreateLog(values) {
  const auth = await authorizeSignedIn();
  if (!auth.ok) return { success: false, error: auth.message };
  const session = auth.session;

  await dbConnect();
  console.log("Values:", values);
  const cleanValues = cleanObject(values);
  console.log("clean values:", cleanValues);
  // Here you should insert the Log into the database
  // let log;
  if (!values._id) {
    const log = await TrashLog.create({
      ...values,
      creator: session._id,
    });
    revalidatePath("/trash"); // Update cached posts
    redirect(`/trash/log/${log._id}`); // Navigate to the new post page

    console.log("New TrashLog:", log);
  } else {
    // Editing an existing log: only its creator or an administrator, and the
    // log stays with whoever created it.
    const existing = await TrashLog.findById(values._id, "creator").lean();
    if (existing && !mayChangeLog(session, existing)) {
      return { success: false, error: NOT_YOUR_LOG };
    }
    const log = await TrashLog.findByIdAndUpdate(
      values._id,
      { ...values, creator: existing?.creator ?? session._id },
      // { ...cleanValues }
      { upsert: true, new: true, runValidators: true }
    );
    revalidatePath("/trash"); // Update cached posts
    redirect(`/trash/log/${log._id}`); // Navigate to the new post page
    console.log("Update TrashLog:", log);
  }
  return { success: true, data: JSON.stringify(log) };
}

export async function getItemsFromLog(useLogId) {
  await dbConnect();
  const id = useLogId; // Get the id from the request parameters
  console.log("id" + id);

  /* find all the data in our database */
  try {
    const trashLog = await TrashLog.findById(id)
      .populate({
        path: "items",
        model: "IndividualTrashItem",
        select: "-__v -createdAt -updatedAt -deleted -creator",
      })
      .lean();

    const trashLogItems = trashLog.items.reduce((acc, doc) => {
      const item = { ...doc };
      item._id = item._id.toString();
      item.itemId = item.itemId.toString();
      item.logId = item.logId.toString();
      item.quantity = item.quantity;
      acc[item.itemId] = item;
      return acc;
    }, {});

    const result = await TrashItem.find(
      { deleted: false, creator: "5e94888191fc50001775feb5" },
      [
        "-creator",
        "-__v",
        "-createdAt",
        "-updatedAt",
        // "-deleted",
      ]
    ).lean();
    const items = result.reduce((acc, doc) => {
      const item = { ...doc }; // Clone the document to avoid mutating the original result
      item._id = item._id.toString();
      item.quantity = 0;
      item.values = {};
      acc[item._id] = item;
      return acc;
    }, {});
    for (const itemId of Object.keys(trashLogItems)) {
      const updatedItem = items[itemId];
      if (updatedItem) {
        updatedItem.quantity = trashLogItems[itemId].quantity;
        updatedItem.values = trashLogItems[itemId];
      }
    }
    // const items = result;
    return { items: items, logId: id };
  } catch (error) {
    console.error("Error looking for trash items from log:", error);
  }
}

export const UploadTrashImage = async (formData) => {
  // Pictures are attached while a log is being filled in, before it is saved,
  // so there is no log to check ownership against yet.
  const auth = await authorizeSignedIn();
  if (!auth.ok) return { success: false, error: auth.message };

  const timestamp = Date.now();
  try {
    // const res = uploadFile(formData);
    console.log("UploadPlantImage:");
    const file = formData.get("file");
    const folderName = "trash/images";
    const fileName = `${timestamp}_${file.name}`;
    const fileBuffer = Buffer.from(await file.arrayBuffer());
    const res = await uploadFileToS3(fileBuffer, fileName, folderName);
    console.log("UploadPlantImage:", res);
    return { success: true, url: res };
  } catch (e) {
    console.error("Error uploading file:", e);
    return { success: false, error: e };
  }
};

// Trash Log Actions

export async function getTrashLogs() {
  await dbConnect();

  /* find all the data in our database */
  const result = await TrashLog.find({ deleted: false }, [
    "-__v",
    "-createdAt",
    "-updatedAt",
  ]).sort({ timeEnd: -1 });

  const trashLogs = result.map((doc) => {
    const log = doc.toObject();

    // We need to convert everything to be JSON serializable
    log._id = String(log._id);
    log.timeStart = Date.parse(log.timeStart);
    log.timeEnd = Date.parse(log.timeEnd);
    console.log(log);
    log.creator = String(log.creator);
    return log;
  });

  return trashLogs;
}

export async function getTrashLogById(id) {
  await dbConnect();
  const log = await TrashLog.findById(id, [
    "-__v",
    "-createdAt",
    "-updatedAt",
  ]).lean();
  log._id = String(log._id);
  log.creator = String(log.creator);
  return log;
}

export async function updateTrashLogById(id, update) {
  const auth = await authorizeLogChange(id);
  if (!auth.ok) return { success: false, error: auth.message };

  // The log stays with whoever created it.
  const { creator, _id, ...changes } = update || {};
  const log = await TrashLog.findByIdAndUpdate(id, changes);
  return log;
}

export async function deleteTrashLogById(id) {
  const auth = await authorizeLogChange(id);
  if (!auth.ok) return { success: false, error: auth.message };

  const log = await TrashLog.findByIdAndUpdate(id, { deleted: true });
  return log;
}

export async function getTrashLogByUser(userId) {
  await dbConnect();
  const logs = await TrashLog.find({ creator: userId, deleted: false }, [
    "-__v",
    "-createdAt",
    "-updatedAt",
  ])
    .sort({ timeEnd: -1 })
    .lean();
  return logs;
}
