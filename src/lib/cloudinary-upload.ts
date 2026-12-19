import { cloudinary } from "../config/cloudinary.js";

interface UploadResult {
  url: string;
  publicId: string;
}

export function uploadBufferToCloudinary(
  buffer: Buffer,
  folder: string,
): Promise<UploadResult> {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: "image" },
      (error, result) => {
        if (error || !result)
          return reject(error ?? new Error("Cloudinary upload failed"));
        resolve({ url: result.secure_url, publicId: result.public_id });
      },
    );
    stream.end(buffer);
  });
}

export function deleteCloudinaryImage(publicId: string) {
  return cloudinary.uploader.destroy(publicId);
}
