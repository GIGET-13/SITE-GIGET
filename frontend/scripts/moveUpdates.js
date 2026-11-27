import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// Résolution de __dirname en ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Chemins Corrects sur Windows
const DIST_DIR = path.join(__dirname, '..', 'dist');
const UPDATES_DIR = 'C:/nginx-1.26.1/html/updates';

// Fonction pour vider un répertoire
function clearDirectory(directory) {
    try {
        if (fs.existsSync(directory)) {
            const files = fs.readdirSync(directory);
            for (const file of files) {
                const filePath = path.join(directory, file);
                if (fs.lstatSync(filePath).isFile()) {
                    fs.unlinkSync(filePath);
                    console.log(`Fichier supprimé: ${file}`);
                }
            }
            console.log(`Le répertoire ${directory} a été vidé.`);
        }
    } catch (error) {
        console.error(`Erreur lors du vidage du répertoire ${directory}:`, error);
    }
}

async function moveFiles() {
    try {
        if (!fs.existsSync(DIST_DIR)) {
            console.error('Le répertoire dist est introuvable');
            process.exit(1);
        }

        if (!fs.existsSync(UPDATES_DIR)) {
            console.log('Création du répertoire updates...');
            fs.mkdirSync(UPDATES_DIR, { recursive: true });
        }

        // Vider le répertoire updates avant de déplacer les fichiers
        clearDirectory(UPDATES_DIR);

        const files = fs.readdirSync(DIST_DIR);

        for (const file of files) {
            const filePath = path.join(DIST_DIR, file);
            const destination = path.join(UPDATES_DIR, file);

            if (fs.lstatSync(filePath).isFile()) {
                console.log(`Déplacement de ${file} vers ${destination}`);
                fs.copyFileSync(filePath, destination);
            }
        }

        console.log('Tous les fichiers ont été déplacés avec succès!');
    } catch (error) {
        console.error('Erreur lors du déplacement des fichiers:', error);
    }
}

moveFiles();
