import { Router } from "express";
import {
  requireMultipartRequest,
  userImageUploadMiddleware,
} from "#features/users/middlewares/userMultipart.middleware";
import { asyncHandler } from "#shared/middlewares/async/asyncHandler.middleware";
import { registerController } from "../controllers/register.controller.js";
import { loginController } from "../controllers/session/login.controller.js";
import { refreshController } from "../controllers/session/refresh.controller.js";
import { selectApiGigetSsoController } from "../controllers/sso/selectApiGigetSso.controller.js";
import { startApiGigetSsoController } from "../controllers/sso/startApiGigetSso.controller.js";
import { startSsoController } from "../controllers/sso/startSso.controller.js";

export const authRoute = Router();

authRoute.post("/login", asyncHandler(loginController));
authRoute.post("/refresh", asyncHandler(refreshController));
authRoute.post("/sso/start", asyncHandler(startSsoController));
authRoute.post("/sso/api-giget/start", asyncHandler(startApiGigetSsoController));
authRoute.post("/sso/api-giget/select", asyncHandler(selectApiGigetSsoController));
authRoute.post(
  "/register",
  requireMultipartRequest,
  userImageUploadMiddleware,
  asyncHandler(registerController),
);
