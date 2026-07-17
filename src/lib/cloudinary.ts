import { v2 as cloudinary } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

export async function uploadVideo(filePath: string, folder: string) {
  const result = await cloudinary.uploader.upload(filePath, {
    resource_type: "video",
    folder,
    eager: [{ streaming_profile: "full_hd", format: "m3u8" }],
    eager_async: true,
  });
  return {
    url: result.secure_url,
    thumbnail: result.secure_url.replace(/\.[^/.]+$/, ".jpg"),
  };
}

export default cloudinary;
