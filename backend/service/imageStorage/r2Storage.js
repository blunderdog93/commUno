import { PutObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";

import crypto from "node:crypto";
import r2 from "../../config/r2.js";

const bucket = process.env.R2_BUCKET_NAME;
const publicUrl = process.env.R2_PUBLIC_URL.replace(/\/+$/, "");

const extensions = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

async function uploadImage(buffer, mimetype) {
  if (!Buffer.isBuffer(buffer)) {
    throw new Error("Invalid image buffer");
  }

  const extension = extensions[mimetype];

  if (!extension) {
    throw new Error("Unsupported image type");
  }

  const key = `posts/${crypto.randomUUID()}.${extension}`;

  await r2.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: buffer,
      ContentType: mimetype,
    }),
  );

  return {
    key,
    url: `${publicUrl}/${key}`,
  };
}

async function deleteImage(key) {
  if (!key) {
    throw new Error("Storage key is required");
  }

  await r2.send(
    new DeleteObjectCommand({
      Bucket: bucket,
      Key: key,
    }),
  );
}

export { uploadImage, deleteImage };
