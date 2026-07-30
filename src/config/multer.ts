import { v2 as cloudinary } from "cloudinary";
import "dotenv/config";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

export interface UploadSignature {
  signature: string;
  timestamp: number;
  apiKey: string;
  cloudName: string;
  folder: string;
}

export function generateUploadSignature(): UploadSignature {
  const timestamp = Math.round(Date.now() / 1000);
  const folder = "letmedoit_uploads";
  const params: Record<string, string | number> = { timestamp, folder };
  const signature = cloudinary.utils.api_sign_request(
    params,
    process.env.CLOUDINARY_API_SECRET!,
  );

  return {
    signature,
    timestamp,
    apiKey: process.env.CLOUDINARY_API_KEY!,
    cloudName: process.env.CLOUDINARY_CLOUD_NAME!,
    folder,
  };
}

export function extractPublicId(imageUrl: string): string | null {
  try {
    const url = new URL(imageUrl);
    const segments = url.pathname.split("/");
    const uploadIndex = segments.indexOf("upload");
    if (uploadIndex === -1) return null;
    const publicIdWithExt = segments.slice(uploadIndex + 2).join("/");
    const dotIndex = publicIdWithExt.lastIndexOf(".");
    return dotIndex === -1 ? publicIdWithExt : publicIdWithExt.slice(0, dotIndex);
  } catch {
    return null;
  }
}

export const deleteImage = async (publicId: string): Promise<void> => {
  try {
    await cloudinary.uploader.destroy(publicId);
  } catch (error) {
    console.error("Erro ao deletar imagem do Cloudinary:", error);
    throw new Error("Failed to delete image from Cloudinary", { cause: error });
  }
};
