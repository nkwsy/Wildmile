import { createPresignedPost } from "@aws-sdk/s3-presigned-post";
import { S3Client } from "@aws-sdk/client-s3";
import { v4 as uuidv4 } from "uuid";
import { denyUnlessAdmin } from "lib/requireLogin";

// Only the achievement badges on /admin/achievements use this, so it allows the
// same roles as that page.
export async function POST(request) {
  const denied = await denyUnlessAdmin("CameraAdmin");
  if (denied) return denied;
  const { filename, contentType, folder } = await request.json();
  let key;
  if (folder) {
    key = `${folder}/${uuidv4()}`;
  } else if (!folder && !filename) {
    key = `${uuidv4()}`;
  }
  try {
    const client = new S3Client({ region: process.env.AWS_REGION });
    const { url, fields } = await createPresignedPost(client, {
      Bucket: process.env.AWS_BUCKET_NAME,
      Key: key,
      Conditions: [
        ["content-length-range", 0, 10485760], // up to 10 MB
        ["starts-with", "$Content-Type", contentType],
      ],
      Fields: {
        acl: "public-read",
        "Content-Type": contentType,
      },
      Expires: 600, // Seconds before the presigned post expires. 3600 by default.
    });

    return Response.json({ url, fields });
  } catch (error) {
    return Response.json({ error: error.message });
  }
}
