import express from "express";
import { registerAllRoutes } from "../routes/routesSystem.js";
import { registerCommonMiddlewares } from "./middlewares/registerCommonMiddlewares.js";
import { registerErrorHandler } from "./middlewares/registerErrorHandler.js";
import { registerHealthRoute } from "./routes/registerHealthRoute.js";
import { registerNotFoundHandler } from "./routes/registerNotFoundHandler.js";

export function createApp(options = {}) {
  const {
    environment = "development",
    enableHelmet = true,
    corsOptions = null,
    bodyLimitMb = 1000,
    staticPaths = null,
  } = options;

  const app = express();

  app.set("trust proxy", 1);

  registerCommonMiddlewares(app, {
    enableHelmet,
    corsOptions,
    bodyLimitMb,
    staticPaths,
  });
  registerHealthRoute(app, { environment });
  registerAllRoutes(app);
  registerNotFoundHandler(app);
  registerErrorHandler(app);

  return app;
}
