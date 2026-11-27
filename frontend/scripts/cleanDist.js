import fs from 'fs';
import path from 'path';

const DIST_DIR = path.join(process.cwd(), 'dist');

// Fonction pour vider le dossier
function clearDirectory(directory) {
    if (fs.existsSync(directory)) {
        fs.rmSync(directory, { recursive: true, force: true });
        console.log(`Le dossier ${directory} a été vidé.`);
    }
}

clearDirectory(DIST_DIR);
