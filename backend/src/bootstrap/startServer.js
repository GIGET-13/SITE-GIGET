import { createCorsOptions } from "#app/cors/createCorsOptions";
import { createApp } from "#app/createApp";
import { listenHttpServer } from "#bootstrap/http/listenHttpServer";
import { handleStartupFailure } from "#bootstrap/startup/handleStartupFailure";
import { connectDB } from "#config/db/connectDB";
import { config } from "#config/env/env.config";
import { validateEnv } from "#config/env/validateEnv";
import { logInfo } from "#shared/utils/logger/log";

export async function startServer() {
  validateEnv();

  const isDev = config.nodeEnv !== "production";

  const app = createApp({
    environment: config.nodeEnv,
    enableHelmet: config.enableHelmet,
    corsOptions: createCorsOptions({
      allowedOrigins: config.corsOrigins,
      allowNullOrigin: config.allowNullOrigin,
      allowAllOrigins: isDev,
    }),
    bodyLimitMb: config.bodyLimitMb,
    staticPaths: config.staticPaths,
  });

  try {
    await connectDB();
    listenHttpServer(app, config);
  } catch (error) {
    handleStartupFailure(error);
  }

  logInfo(`Bootstrap terminé pour ${config.appName}.`);
}
