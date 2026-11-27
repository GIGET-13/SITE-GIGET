import bcrypt from "bcryptjs";
import mongoose from "mongoose";

async function seed() {
  await mongoose.connect("mongodb://localhost:27017/giget");
  console.log("Connecté à MongoDB");

  const db = mongoose.connection.db;

  // 1. Users
  const usersCol = db.collection("users");
  const count = await usersCol.countDocuments();
  if (count === 0) {
    const hash = await bcrypt.hash("DemoGiget2026!", 10);
    const users = [
      {
        username: "admin",
        emails: ["admin@giget.fr"],
        password: hash,
        role: "Administrateur",
        initiale: "AD",
        image: "default.png",
        aliases: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        username: "cst_dupont",
        emails: ["dupont@giget.fr"],
        password: hash,
        role: "Consultant",
        initiale: "JD",
        image: "default.png",
        aliases: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        username: "erilia",
        emails: ["contact@erilia.fr", "patrimoine@erilia.fr"],
        password: hash,
        role: "Adhérent",
        initiale: "ER",
        image: "default.png",
        aliases: ["erilia_paca", "erilia_marseille"],
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        username: "otis_marseille",
        emails: ["service@otis.com"],
        password: hash,
        role: "Prestataire",
        initiale: "OT",
        image: "default.png",
        aliases: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];
    await usersCol.insertMany(users);
    console.log("✓ Utilisateurs insérés");
  }

  const adminUser = await usersCol.findOne({ username: "admin" });
  const cstUser = await usersCol.findOne({ username: "cst_dupont" });
  const adherentUser = await usersCol.findOne({ username: "erilia" });
  const prestaUser = await usersCol.findOne({ username: "otis_marseille" });

  // 2. Rapports
  const rapportsCol = db.collection("rapports");
  const rCount = await rapportsCol.countDocuments();
  if (rCount === 0 && cstUser && adherentUser && prestaUser) {
    const sampleRapports = [
      {
        name: "JD15042026-ERILIA-VDASC-PINS-MARSEILLE",
        category: "VD ASCENSEUR",
        residency: "Résidence Les Pins",
        localisation: "Marseille",
        status: 3,
        date: "15/04/2026",
        date_email: new Date(),
        from: cstUser._id,
        to: adherentUser._id,
        prestataire: prestaUser._id,
        filepath: "documents/valides",
        extensions: ["pdf", "xlsx"],
        errors: [],
        type: "Contrôle Quinquennal",
        updated: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        name: "JD22042026-ERILIA-MPASC-ROCHES-AUBAGNE",
        category: "MP ASC",
        residency: "Les Roches Rouges",
        localisation: "Aubagne",
        status: 0,
        date: "22/04/2026",
        from: cstUser._id,
        to: adherentUser._id,
        prestataire: prestaUser._id,
        filepath: "documents/attente-traitement",
        extensions: ["pdf"],
        errors: [],
        type: "Audit Périodique",
        updated: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        name: "JD30042026-ERILIA-CTQ-LAVANDES-AIX",
        category: "CONTRÔLE TECHNIQUE",
        residency: "Le Parc des Lavandes",
        localisation: "Aix-en-Provence",
        status: 7,
        date: "30/04/2026",
        from: cstUser._id,
        to: adherentUser._id,
        prestataire: prestaUser._id,
        filepath: "documents/attente-modifications",
        extensions: ["pdf", "xlsx"],
        errors: ["Manque la signature de l'ascensoriste", "Numéro de machinerie erroné"],
        type: "Contrôle Réglementaire",
        updated: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];
    await rapportsCol.insertMany(sampleRapports);
    console.log("✓ Rapports insérés");
  }

  // 3. Reserves
  const reservesCol = db.collection("reserves");
  const resCount = await reservesCol.countDocuments();
  const r1 = await rapportsCol.findOne({ status: 3 });
  if (resCount === 0 && r1 && adherentUser && prestaUser) {
    const sampleReserve = {
      rapport: r1._id,
      prestataire: prestaUser._id,
      adherent: adherentUser._id,
      typeDeDiag: "VD ASCENSEUR",
      exercice: "2026",
      dateVisite: new Date("2026-04-15"),
      nomPrestataire: "OTIS",
      bailleur: "Erilia",
      designation: "Résidence Les Pins Bat A",
      adresse: "123 Avenue du Prado",
      ville: "Marseille",
      cp: "13008",
      numInstallation: "ASC-84920",
      reservesContrat: [
        {
          description: "Remplacement contacteur de parachute et nettoyage cuvette",
          leveeLe: null,
          priorite: "P1",
          echeance: new Date("2026-05-15"),
          commentairePrestataire: "Pièce en commande chez le constructeur",
          nbJoursLevee: 0,
          leveeDansDelais: false,
          horsDelais: false,
          nonLeveeEncoreDansDelais: true,
          nonLeveeHorsDelais: false,
          nbJoursRetard: 0,
          photo: [],
          mailEnvoye: false,
        },
      ],
      reservesProprietaire: [
        {
          description: "Mise en place d'un éclairage de secours normalisé en machinerie",
          devisEmisLe: new Date("2026-04-20"),
          numDevis: "DEV-2026-098",
          montantHT: 1450,
          photo: [],
          mailEnvoye: false,
        },
      ],
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    await reservesCol.insertOne(sampleReserve);
    console.log("✓ Réserves insérées");
  }

  // 4. Emails
  const emailsCol = db.collection("emails");
  const eCount = await emailsCol.countDocuments();
  if (eCount === 0 && adherentUser) {
    await emailsCol.insertOne({
      from: "contact@giget.fr",
      to: "contact@erilia.fr",
      subject: "Rapport d'inspection - Résidence Les Pins",
      body: "Veuillez trouver ci-joint le rapport validé pour la Résidence Les Pins.",
      attachments: [
        {
          filename: "rapport_les_pins.pdf",
          path: "documents/valides/rapport.pdf",
          contentType: "application/pdf",
        },
      ],
      cc: "",
      type: "RAPPORTS VALIDES",
      adherent_id: adherentUser._id,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    console.log("✓ Email d'audit inséré");
  }

  await mongoose.disconnect();
  console.log("Seed terminé avec succès !");
}

seed();
