import fs from "fs";
import path from "path";
import crypto from "crypto";

const CACHE_DIR = path.join(process.cwd(), "data", "cached-images");

function ensureCacheDir() {
  if (!fs.existsSync(CACHE_DIR)) {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
  }
}

function getExtension(url: string): string {
  try {
    const pathname = new URL(url).pathname;
    const ext = path.extname(pathname).split("?")[0];
    if ([".jpg", ".jpeg", ".png", ".gif", ".webp", ".svg", ".avif"].includes(ext.toLowerCase())) {
      return ext;
    }
  } catch {}
  return ".jpg";
}

function getStableHash(notionId: string, index: number, type: string): string {
  return crypto.createHash("md5").update(`${notionId}-${type}-${index}`).digest("hex");
}

export async function cacheImage(url: string, notionId: string, index: number, type: string): Promise<string> {
  ensureCacheDir();

  const stableFilename = `${getStableHash(notionId, index, type)}${getExtension(url)}`;
  const filePath = path.join(CACHE_DIR, stableFilename);
  const servePath = `/cached-images/${stableFilename}`;

  if (fs.existsSync(filePath)) {
    const stat = fs.statSync(filePath);
    if (stat.size > 0) {
      return servePath;
    }
  }

  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!response.ok) {
      console.error(`Failed to download image: ${response.status} ${url.substring(0, 80)}`);
      if (fs.existsSync(filePath)) return servePath;
      return url;
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    fs.writeFileSync(filePath, buffer);
    return servePath;
  } catch (error) {
    console.error(`Error caching image:`, error);
    if (fs.existsSync(filePath)) return servePath;
    return url;
  }
}

export async function cacheLocationImages(
  location: any,
  notionId: string
): Promise<{ photo: string | null; photos: string[]; postcardImage: string | null; postcardImages: string[] }> {
  const result: { photo: string | null; photos: string[]; postcardImage: string | null; postcardImages: string[] } = {
    photo: null,
    photos: [],
    postcardImage: null,
    postcardImages: [],
  };

  if (location.photo) {
    result.photo = await cacheImage(location.photo, notionId, 0, "photo");
  }

  if (location.photos && location.photos.length > 0) {
    result.photos = await Promise.all(
      location.photos.map((url: string, i: number) => cacheImage(url, notionId, i, "photos"))
    );
  }

  if (location.postcardImage) {
    result.postcardImage = await cacheImage(location.postcardImage, notionId, 0, "postcard");
  }

  if (location.postcardImages && location.postcardImages.length > 0) {
    result.postcardImages = await Promise.all(
      location.postcardImages.map((url: string, i: number) => cacheImage(url, notionId, i, "postcard"))
    );
  }

  return result;
}
