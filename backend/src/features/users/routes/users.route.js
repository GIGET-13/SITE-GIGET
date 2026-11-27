import { Router } from "express";
import {
  requireMultipartRequest,
  userImageUploadMiddleware,
} from "#features/users/middlewares/userMultipart.middleware";
import { asyncHandler } from "#shared/middlewares/async/asyncHandler.middleware";
import { deprecationNotice } from "#shared/middlewares/deprecation.middleware";
import { deleteUserController } from "../controllers/deleteUser.controller.js";
import { listUsersController } from "../controllers/listUsers.controller.js";
import { listUsersEmailsByRoleController } from "../controllers/listUsersEmailsByRole.controller.js";
import { updateUserController } from "../controllers/updateUser.controller.js";

export const usersRoute = Router();

usersRoute.get("/", asyncHandler(listUsersController));
usersRoute.get("/emails", asyncHandler(listUsersEmailsByRoleController));
usersRoute.put(
  "/:id",
  requireMultipartRequest,
  userImageUploadMiddleware,
  asyncHandler(updateUserController),
);
usersRoute.delete("/:id", asyncHandler(deleteUserController));

// Compatibilité (déprécié) — anciennes adresses conservées le temps de la
// phase de compatibilité ; cf. documentation « API GIGET → conventions ».
usersRoute.get(
  "/all_emails",
  deprecationNotice("/api/users/emails"),
  asyncHandler(listUsersEmailsByRoleController),
);
usersRoute.post(
  "/edit",
  deprecationNotice("/api/users/:id"),
  requireMultipartRequest,
  userImageUploadMiddleware,
  asyncHandler(updateUserController),
);
usersRoute.post("/delete", deprecationNotice("/api/users/:id"), asyncHandler(deleteUserController));

usersRoute.all(/.*/, (req, res) => {
  // Contrat d'erreur unique GIGET : enveloppe `{ success: false, error: {
  // message, details } }` (cf. documentation « Référence API » § Format
  // d'erreur).
  res.status(501).json({
    success: false,
    error: {
      message: "Feature 'users' non encore migrée dans backend-2.",
      details: {
        method: req.method,
        path: req.originalUrl,
      },
    },
  });
});
