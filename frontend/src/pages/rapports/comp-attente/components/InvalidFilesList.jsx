import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Check } from "lucide-react";
import { PdfPreviewRenderer } from "@/components/datatable/renderers/pdf-preview-renderer";
import { renderExtensionBadges } from "../utils/extensionUtils";

export const InvalidFilesList = ({ invalidFiles }) => {
  if (invalidFiles.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center">
        <div className="bg-gray-100 rounded-full p-3 mb-3">
          <Check className="h-6 w-6 text-gray-500" />
        </div>
        <h3 className="text-lg font-medium text-gray-900 mb-2">
          Aucun fichier invalide trouvé
        </h3>
        <p className="text-sm text-gray-500 max-w-md">
          Tous les fichiers détectés dans AA Site sont correctement formatés.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2 pt-2">
      {invalidFiles.map((file, index) => {
        // Utilisation directe de l'erreur du backend
        const errorMessage =
          file.error || "Format incorrect (structure non conforme).";
        // Utilisation des erreurs détaillées si disponibles, sinon une liste avec l'erreur principale
        const errors = file.errorDetails || [errorMessage];

        return (
          <Card key={index} className="p-3 border border-red-100">
            <div className="flex items-start gap-3">
              <Badge
                variant="destructive"
                className="h-2 w-2 p-0 rounded-full mt-1 flex-shrink-0"
              />
              <div className="flex-grow">
                <h3 className="font-semibold text-red-800 flex items-center gap-1">
                  {file.name}
                  {file.pdfBase64 && (
                    <PdfPreviewRenderer
                      pdfBase64={file.pdfBase64}
                      fileName={file.name}
                      iconSize="h-5 w-5"
                      iconColor="text-blue-600"
                    />
                  )}
                </h3>

                <div className="pl-3 mt-1 border-l-2 border-red-300 space-y-1">
                  {/* Afficher l'erreur principale si pas de détails */}
                  {!file.errorDetails && (
                    <p className="text-xs text-red-700">• {errorMessage}</p>
                  )}

                  {/* Afficher les erreurs détaillées si disponibles */}
                  {file.errorDetails &&
                    errors.map((error, i) => (
                      <p key={i} className="text-xs text-red-700">
                        • {error}
                      </p>
                    ))}

                  <p className="text-xs text-gray-500 italic mt-1">
                    Format attendu :
                    EE25122025-ADHERENT-CATEGORIE-RESIDENCE-LOCALISATION
                  </p>
                </div>

                <div className="flex items-center gap-2 mt-2">
                  <span className="text-xs text-gray-600 font-medium">
                    Extensions :
                  </span>
                  <div className="flex gap-1 flex-wrap">
                    {renderExtensionBadges(file.extensions)}
                  </div>
                </div>
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
};
