"use server";
import { revalidatePath } from "next/cache";
import { authorize, ADMIN_ROLES } from "lib/apiAuth";
// uploadFileToS3 lives in lib/s3Upload.js so that it is not itself callable
// as a server action: it writes to whatever S3 key it is given.
import { uploadFileToS3 } from "lib/s3Upload";

export async function uploadFile(prevState, formData) {
  // Nothing in the app uses this general-purpose upload, so it is limited to
  // administrators.
  const auth = await authorize(ADMIN_ROLES);
  if (!auth.ok) return { status: "error", message: auth.message };

  try {
    console.log("uploadFile:", formData);
    const file = formData.get("file");

    if (file.size === 0) {
      return { status: "error", message: "Please select a file." };
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const fileURL = await uploadFileToS3(buffer, file.name);

    revalidatePath("/");
    return {
      status: "success",
      message: "File has been upload.",
      fileUrl: fileURL,
    };
  } catch (error) {
    console.error("Error uploading file:", error);
    return { status: "error", message: "Failed to upload file." };
  }
}
