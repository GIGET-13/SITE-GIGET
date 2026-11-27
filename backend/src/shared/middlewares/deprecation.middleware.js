import { logWarn } from "#shared/utils/logger/log";

// Avertissements déjà émis : l'alias est identifié par sa méthode et son
// chemin (sans query), donc la mémoire reste bornée.
const warnedAliases = new Set();

/**
 * Signale une adresse de compatibilité (alias d'une adresse normalisée)
 * conformément à la RFC 8594 : en-têtes `Deprecation` / `Link`, et un
 * avertissement dans le journal du serveur, une fois par alias.
 *
 * Les alias sont conservés le temps de la phase de compatibilité ouverte par
 * la normalisation des adresses ; ils sont documentés dans la référence
 * `documentation/src/content/docs/giget/api/index.mdx`.
 *
 * @param {string} canonical - Adresse canonique qui remplace l'alias.
 * @returns {import("express").RequestHandler}
 */
export function deprecationNotice(canonical) {
  return (req, res, next) => {
    res.setHeader("Deprecation", "true");
    res.setHeader("Link", `<${canonical}>; rel="successor-version"`);

    const alias = `${req.method} ${req.baseUrl}${req.path}`;
    if (!warnedAliases.has(alias)) {
      warnedAliases.add(alias);
      logWarn(`Adresse dépréciée : ${alias} — utiliser ${canonical}.`);
    }

    next();
  };
}
