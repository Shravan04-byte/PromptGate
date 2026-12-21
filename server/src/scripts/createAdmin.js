import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectDatabase } from "../config/database.js";
import { env } from "../config/env.js";
import { User } from "../models/User.js";

if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) {
  throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD in the environment before creating an admin");
}

await connectDatabase();
const passwordHash = await bcrypt.hash(env.ADMIN_PASSWORD, 12);
await User.updateOne(
  { email: env.ADMIN_EMAIL.toLowerCase() },
  { $setOnInsert: { email: env.ADMIN_EMAIL.toLowerCase(), passwordHash } },
  { upsert: true }
);
await mongoose.disconnect();
process.stdout.write("Admin account is ready.\n");
