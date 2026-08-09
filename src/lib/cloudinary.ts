import { v2 as cloudinary } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

export async function uploadMedia(file: string, folder: string, resourceType: "image" | "video" | "auto" = "auto") {
  const result = await cloudinary.uploader.upload(file, {
    resource_type: resourceType,
    folder,
    upload_preset: "social_media",
  });
  return result.secure_url;
}

export async function uploadVideo(filePath: string, folder: string) {
  const result = await cloudinary.uploader.upload(filePath, {
    resource_type: "video",
    folder,
    upload_preset: "social_media",
  });
  return {
    url: result.secure_url,
    thumbnail: result.secure_url.replace(/\.[^/.]+$/, ".jpg"),
  };
}

export default cloudinary;
