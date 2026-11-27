import { createContext } from "react";

// Contexte pour partager les résultats du scan entre les composants
export const ScanContext = createContext({
  scanResults: {
    valides: [],
    invalides: [],
  },
  setScanResults: () => {},
});
