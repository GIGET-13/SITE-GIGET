import { logError } from "#shared/utils/logger/log";

export function handleStartupFailure(error) {
  logError("Échec du démarrage du serveur", error);
  process.exit(1);
}
