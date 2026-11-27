export function createCorsOptions(options = {}) {
  const { allowedOrigins = [], allowNullOrigin = false, allowAllOrigins = false } = options;

  return {
    origin(origin, callback) {
      if (allowAllOrigins) {
        callback(null, true);
        return;
      }

      if (!origin) {
        callback(null, true);
        return;
      }

      if (origin === "null" && allowNullOrigin) {
        callback(null, true);
        return;
      }

      if (allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }

      callback(new Error(`Not allowed by CORS: ${origin}`));
    },
    credentials: true,
  };
}
