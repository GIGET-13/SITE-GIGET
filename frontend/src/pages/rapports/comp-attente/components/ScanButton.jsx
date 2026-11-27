import { Button } from "@/components/ui/button";
import { RefreshCw, Search } from "lucide-react";

// Modifier le composant pour accepter les fonctions de réinitialisation
export const ScanButton = ({
  onScan,
  scanning,
  setFileErrors,
  setFileSuccesses,
}) => (
  <Button
    className="flex items-center gap-2 bg-purple-600 hover:bg-purple-700"
    onClick={() => {
      // Réinitialiser les messages avant de lancer le scan
      setFileErrors([]);
      setFileSuccesses([]);
      onScan();
    }}
    disabled={scanning}
    variant="default"
  >
    {scanning ? (
      <RefreshCw className="h-4 w-4 animate-spin" />
    ) : (
      <Search className="h-4 w-4" />
    )}
    <span>{scanning ? "Scan en cours..." : "Scanner AA site"}</span>
  </Button>
);
