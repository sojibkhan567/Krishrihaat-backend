// src/config/db.ts
import { MongoClient } from "mongodb";
import { env } from "./env.js";

export const mongoClient = new MongoClient(env.mongoUri);
export const db = mongoClient.db("krishihaat_db");

export async function connectDB() {
  await mongoClient.connect();
  console.log("✅ MongoDB connected:", db.databaseName);
}
