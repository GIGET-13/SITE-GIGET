import { logInfo } from "#shared/utils/logger/log";

export function listenHttpServer(app, config) {
  app.listen(config.port, "0.0.0.0", () => {
    logInfo(`${config.appName} écoute sur http://0.0.0.0:${config.port}`);
  });
}
