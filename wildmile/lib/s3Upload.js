import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

// Deliberately not a "use server" file. Every export of a "use server" file is
// a public HTTP endpoint, and this function takes the S3 key from its
// arguments. Server actions call it after they have checked the caller.

const s3Client = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

export async function uploadFileToS3(file, fileName, folderName) {
  const bucketName = process.env.AWS_BUCKET_NAME;
  const region = process.env.AWS_REGION;
  console.log("uploadFileToS3:", file, fileName);
  const params = {
    Bucket: bucketName,
    Key: `${folderName}/${fileName}`,
    Body: file, // use fileBuffer for sharp
    ContentType: "image/jpg, image/jpeg, image/png",
    // ContentType: file.type
  };
  const command = new PutObjectCommand(params);
  try {
    const response = await s3Client.send(command);
    console.log("File uploaded successfully:", response);
    const fileUrl = `https://${bucketName}.s3.${region}.amazonaws.com/${folderName}/${fileName}`;
    return fileUrl;
  } catch (error) {
    throw error;
  }
}
