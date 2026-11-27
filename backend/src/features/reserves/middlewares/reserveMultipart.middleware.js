import multer from "multer";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 1000 * 1024 * 1024,
    files: 10000,
    fields: 50,
  },
});

export const reservePhotoUploadMiddleware = upload.single("photo");

export function requireReserveMultipartRequest(req, res, next) {
  if (!req.is("multipart/form-data")) {
    res.status(400).json({ success: false, message: "Requête multipart attendue" });
    return;
  }

  next();
}
