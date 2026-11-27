import mongoose from "mongoose";
import { config } from "#config/env/env.config";
import { logError, logInfo } from "#shared/utils/logger/log";

let isConnected = false;

export async function connectDB() {
  if (isConnected) {
    return mongoose.connection;
  }

  try {
    await mongoose.connect(config.mongodbUri);
    isConnected = true;
    logInfo("MongoDB connecté.");
    return mongoose.connection;
  } catch (error) {
    logError("Échec de connexion à MongoDB.", error);
    throw error;
  }
}
