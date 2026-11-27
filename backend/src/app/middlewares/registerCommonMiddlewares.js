import path from "node:path";
import { fileURLToPath } from "node:url";
import cors from "cors";
import express from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import { requireStaticAssetAuth } from "#features/users/auth/middlewares/apiAuth.middleware";
import { logger } from "#shared/utils/logger/log";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendRoot = path.resolve(__dirname, "../../..");

export function registerCommonMiddlewares(app, options = {}) {
  const {
    enableHelmet = true,
    corsOptions = null,
    bodyLimitMb = 1000,
    staticPaths = null,
  } = options;

  app.use((req, _res, next) => {
    req.log = logger.child({});
    next();
  });

  const resolvedImagesDir = path.resolve(backendRoot, staticPaths?.imagesDir || "./img/users");
  const resolvedDocumentsDir = path.resolve(
    backendRoot,
    staticPaths?.documentsDir || "./documents",
  );

  if (enableHelmet) {
    app.use(
      helmet({
        crossOriginResourcePolicy: { policy: "cross-origin" },
      }),
    );
  }

  app.use(
    rateLimit({
      windowMs: 60000,
      max: 100,
      standardHeaders: true,
      legacyHeaders: false,
    }),
  );
  app.use(cors(corsOptions || undefined));
  app.use(express.json({ limit: `${bodyLimitMb}mb` }));
  app.use(express.urlencoded({ extended: true, limit: `${bodyLimitMb}mb` }));
  app.use("/images", requireStaticAssetAuth, express.static(resolvedImagesDir));
  app.use("/documents", requireStaticAssetAuth, express.static(resolvedDocumentsDir));
}
