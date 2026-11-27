import { UserModel } from "#features/users/models/user.model";

/**
 * Résout l'_id d'un utilisateur à partir de son nom d'utilisateur.
 *
 * ⚠️ Le filtre complémentaire ne doit **jamais** être fusionné par spread :
 * un appel avec une contrainte complémentaire de type
 * `resolveUserIdByUsername(nom, { username: { $ne: "..." } })`
 * verrait sa clé `username` écrasée par le spread, et la requête renverrait un
 * utilisateur arbitraire au lieu de celui demandé (rapports rattachés au mauvais
 * adhérent). On combine donc en `$and`, comme le faisait l'ancien backend.
 *
 * @param {string} username - Nom d'utilisateur recherché.
 * @param {object} [query] - Contrainte supplémentaire (ex. exclusion d'un compte).
 * @returns {Promise<import("mongoose").Types.ObjectId|null>}
 */
export async function resolveUserIdByUsername(username, query = {}) {
  if (!username) {
    return null;
  }

  const filter =
    query && Object.keys(query).length > 0 ? { $and: [{ username }, query] } : { username };

  const user = await UserModel.findOne(filter).select("_id").lean();
  return user?._id || null;
}

export function analyzeFileNameErrors(fileName) {
  const errors = [];
  const tirets = fileName.split("-").length - 1;

  if (tirets !== 4) {
    errors.push(`${tirets} tirets (-) trouvés sur 4 nécessaires.`);
  }

  const prefixDateRegex = /^([A-Za-z]{2,3})(\d{8})/;
  if (!prefixDateRegex.test(fileName)) {
    if (!/^[A-Za-z]{2,3}/.test(fileName)) {
      errors.push("Identifiant consultant (2-3 lettres) manquant.");
    }
    if (!/^[A-Za-z]{2,3}\d{8}/.test(fileName)) {
      errors.push("Date (8 chiffres) incorrecte ou manquante.");
    }
  }

  if (/copie|copy/i.test(fileName)) {
    errors.push("DOUBLON possible, vérifier les fichiers présents dans AA Site.");
  }

  return errors;
}
