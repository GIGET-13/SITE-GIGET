import { Wifi, WifiOff } from "lucide-react";
import { useOnlineStatus } from "@/utils/is-connected-to-internet";

export function ConnectivityIndicator() {
  // Vérifier la connexion toutes les 10 secondes
  const isOnline = useOnlineStatus(10000);

  return (
    <div className="flex items-center gap-2 px-3 py-2 mt-auto mb-2 rounded-md text-sm">
      {isOnline ? (
        <>
          <Wifi className="h-4 w-4 text-green-500" />
          <span className="text-green-500">Connecté à Internet</span>
        </>
      ) : (
        <>
          <WifiOff className="h-4 w-4 text-red-500" />
          <span className="text-red-500">Déconnecté d'Internet</span>
        </>
      )}
    </div>
  );
}
