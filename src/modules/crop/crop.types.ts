import type { ObjectId } from "mongodb";

export const cropCategories = [
  "Fruit",
  "Vegetable",
  "Rice & Grain",
  "Fish",
  "Honey & Dairy",
  "Spice",
] as const;

export type CropCategory = (typeof cropCategories)[number];

export interface Crop {
  _id?: ObjectId;
  name: string;
  category: CropCategory;
  image: string; // Cloudinary secure_url
  imagePublicId: string; // needed to delete/replace the asset — not in the client-facing doc, strip it in responses if you prefer
  season: string;
  description: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
