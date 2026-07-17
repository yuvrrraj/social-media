import ImageKit from "@imagekit/nodejs";

const imagekit = new ImageKit({
  privateKey: process.env.IMAGEKIT_PRIVATE_KEY!,
});

export async function uploadImage(
  file: string,
  fileName: string,
  folder: string = "/posts"
) {
  const result = await imagekit.files.upload({ file, fileName, folder });
  return result.url;
}

export function getImageUrl(path: string, transforms?: object) {
  const urlEndpoint = process.env.NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT!;
  const url = new URL(path, urlEndpoint);
  return url.toString();
}

export default imagekit;
