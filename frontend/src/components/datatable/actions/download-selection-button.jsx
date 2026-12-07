import { Button } from "@/components/ui/button";
import axios from "axios";
import { saveAs } from "file-saver";
import { Download } from "lucide-react";

export const DownloadSelectionButton = ({ ids }) => {
  const isDisabled = !Array.isArray(ids) || ids.length === 0;

  const handleDownload = async () => {
    if (isDisabled) {
      return alert("Aucun rapport sélectionné.");
    }

    try {
      const response = await axios.post(
        "/api/rapports/download",
        { ids },
        { responseType: "blob" },
      );

      const blob = new Blob([response.data], { type: "application/zip" });
      saveAs(blob, "rapports.zip");
    } catch (error) {
      console.error("Erreur lors du téléchargement :", error);
      alert("Erreur lors du téléchargement du fichier ZIP.");
    }
  };

  return (
    <Button
      onClick={handleDownload}
      disabled={isDisabled}
      className={`flex items-center gap-2
                ${
                  isDisabled
                    ? "bg-gray-200 text-gray-500 cursor-not-allowed"
                    : "bg-blue-600 hover:bg-blue-700 text-white"
                }`}
    >
      <Download className="w-4 h-4" />
      Télécharger la sélection ({ids?.length || 0})
    </Button>
  );
};
