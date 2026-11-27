import mongoose from "mongoose";
import { config } from "#config/env/env.config";
import { resolveScriptMongoConfig } from "./shared/resolveScriptMongoConfig.mjs";

async function fixRefs() {
  if (config.isProd) {
    throw new Error("fix-refs: production target is not allowed.");
  }

  // Cible explicite obligatoire : jamais d'écriture massive sans choix conscient.
  const target = resolveScriptMongoConfig({ requireExplicit: true });

  await mongoose.connect(target.mongoUri);

  if (mongoose.connection.db.databaseName !== target.databaseName) {
    throw new Error(
      `fix-refs: connected database "${mongoose.connection.db.databaseName}" does not match requested target "${target.databaseName}".`,
    );
  }

  const db = mongoose.connection.db;
  const admin = await db.collection("users").findOne({ username: "admin" });
  const adherent =
    (await db.collection("users").findOne({ role: "Adhérent" })) || admin;
  const presta =
    (await db.collection("users").findOne({ role: "Prestataire" })) || admin;

  if (!admin) {
    throw new Error("fix-refs: no admin user found in the target database.");
  }

  await db.collection("rapports").updateMany(
    {},
    {
      $set: { from: admin._id, to: adherent._id, prestataire: presta._id },
    },
  );

  await db.collection("reserves").updateMany(
    {},
    {
      $set: { adherent: adherent._id, prestataire: presta._id },
    },
  );

  console.log("Relations synchronisées avec succès !");
  await mongoose.disconnect();
}

fixRefs().catch((error) => {
  console.error(error?.message ?? error);
  process.exitCode = 1;
  process.exit();
});
