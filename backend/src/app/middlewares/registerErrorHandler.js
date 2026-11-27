import { errorHandler } from "../../shared/middlewares/errorHandler.middleware.js";

export function registerErrorHandler(app) {
  app.use(errorHandler);
}
