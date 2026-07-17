import ImageKit from "@imagekit/nodejs";

const imagekit = new ImageKit({
  publicKey: process.env.NEXT_PUBLIC_IMAGEKIT_PUBLIC_KEY!,
  privateKey: process.env.IMAGEKIT_PRIVATE_KEY!,
  urlEndpoint: process.env.NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT!,
});

export async function uploadImage(
  file: string,
  fileName: string,
  folder: string = "/posts"
) {
  const result = await imagekit.upload({ file, fileName, folder });
  return result.url;
}

export function getImageUrl(path: string, transforms?: object) {
  return imagekit.url({ path, transformation: [transforms || {}] });
}

export default imagekit;
