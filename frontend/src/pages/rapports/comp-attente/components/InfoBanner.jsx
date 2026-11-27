import { Badge } from "@/components/ui/badge";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { PdfPreviewRenderer } from "@/components/datatable/renderers/pdf-preview-renderer";
import {
  Check,
  X,
  Calendar,
  User,
  Building,
  MapPin,
  FileIcon,
  AlertOctagon,
  FileWarning,
  XCircle,
  RefreshCcw,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { renderExtensionBadges } from "../utils/extensionUtils";
import axios from "axios";
import { toast } from "@/components/toast";
import { useContext, useState } from "react";
import { ScanContext } from "../context/ScanContext";

export const InfoBanner = ({
  fileErrors,
  fileSuccesses,
  setFileErrors,
  setFileSuccesses,
}) => {
  // État pour suivre les fichiers en cours de traitement
  const [processingFiles, setProcessingFiles] = useState({});

  // Accéder aux résultats du scan via le contexte pour récupérer les pdfBase64
  const { scanResults } = useContext(ScanContext) || {
    scanResults: { valides: [], invalides: [] },
  };

  const hasErrors = fileErrors.length > 0;
  const hasSuccesses = fileSuccesses.length > 0;

  if (!hasErrors && !hasSuccesses) return null;

  // Regrouper les erreurs par nom de fichier
  const groupedErrors = fileErrors.reduce((acc, error) => {
    if (!acc[error.file]) {
      acc[error.file] = [];
    }
    acc[error.file].push(error);
    return acc;
  }, {});

  // Trouver le pdfBase64 correspondant à un fichier dans les résultats du scan
  const findPdfBase64 = (fileName) => {
    // Chercher dans les fichiers valides
    const validFile = scanResults.valides?.find(
      (file) => file.name === fileName
    );
    if (validFile?.pdfBase64) return validFile.pdfBase64;

    // Chercher dans les fichiers invalides
    const invalidFile = scanResults.invalides?.find(
      (file) => file.name === fileName
    );
    if (invalidFile?.pdfBase64) return invalidFile.pdfBase64;

    return null;
  };

  // Fonction pour gérer le remplacement de fichier
  const handleReplace = async (fileName, status, ext) => {
    // Marquer ce fichier comme en cours de traitement
    setProcessingFiles((prev) => ({ ...prev, [`${fileName}-${ext}`]: true }));

    try {
      // Récupérer le pdfBase64 du fichier source
      const pdfBase64 = findPdfBase64(fileName);

      if (!pdfBase64) {
        toast.error("Erreur", {
          description:
            "Le PDF source n'est pas disponible pour le remplacement",
        });
        return;
      }

      const response = await axios.post(
        "https://giget.fr/api/rapports/update-files",
        {
          name: fileName,
          extension: ext,
          status: status,
          file: pdfBase64,
        }
      );

      // Définir les extensions Excel connues
      const excelExtensions = ["xlsx", "xls", "xlsm", "xlsb"];

      // Vérifier si l'extension est Excel
      const isExcel = excelExtensions.includes(ext.toLowerCase());

      // Améliorer la logique de filtrage pour mieux gérer Excel et PDF
      setFileErrors(
        fileErrors.filter((err) => {
          // Si ce n'est pas le même fichier, garder l'erreur
          if (err.file !== fileName) return true;

          // Pour les fichiers Excel
          if (isExcel) {
            // Vérifier si l'erreur est liée à Excel de plusieurs façons
            const excelInConflicting = err.details?.conflictingExtensions?.some(
              (e) => excelExtensions.includes(e.toLowerCase())
            );
            const excelInError =
              err.error?.toLowerCase().includes("excel") ||
              excelExtensions.some((e) => err.error?.toLowerCase().includes(e));

            // Supprimer l'erreur si elle est liée à Excel
            return !(excelInConflicting || excelInError);
          }
          // Pour les fichiers PDF
          else if (ext.toLowerCase() === "pdf") {
            const pdfInConflicting = err.details?.conflictingExtensions?.some(
              (e) => e.toLowerCase() === "pdf"
            );
            const pdfInError = err.error?.toLowerCase().includes("pdf");

            // Supprimer l'erreur si elle est liée à PDF
            return !(pdfInConflicting || pdfInError);
          }

          // Pour les autres extensions
          return !(
            err.details?.conflictingExtensions?.some(
              (e) => e.toLowerCase() === ext.toLowerCase()
            ) || err.error?.toLowerCase().includes(ext.toLowerCase())
          );
        })
      );

      // Ajouter le succès à la liste des succès
      if (response.data.successes && response.data.successes.length > 0) {
        // Ajouter aux succès existants sans perdre les anciens
        setFileSuccesses((prev) => [...prev, ...response.data.successes]);
      }

      toast.success("Succès", {
        description: `Le fichier ${fileName}.${ext} a été remplacé avec succès`,
      });
    } catch (err) {
      console.error("Erreur de remplacement :", err);
      toast.error("Erreur", {
        description: "Erreur lors du remplacement du fichier",
      });
    } finally {
      // Fin du traitement pour ce fichier
      setProcessingFiles((prev) => {
        const newState = { ...prev };
        delete newState[`${fileName}-${ext}`];
        return newState;
      });
    }
  };

  return (
    <div className="space-y-4 mb-4">
      {hasSuccesses && (
        <Accordion
          type="single"
          collapsible
          className="bg-green-50 border border-green-300 rounded-lg"
        >
          <AccordionItem value="successes" className="border-none">
            <AccordionTrigger className="px-4 py-3 hover:no-underline">
              <div className="flex items-center gap-2 text-green-800 font-semibold">
                <Check className="h-5 w-5" />
                <span>Rapports enregistrés</span>
                <Badge
                  variant="secondary"
                  className="ml-2 bg-green-100 text-green-800"
                >
                  {fileSuccesses.length}
                </Badge>
              </div>
            </AccordionTrigger>
            <AccordionContent>
              <div className="px-4 pb-4">
                <div className="max-h-[400px] overflow-y-auto">
                  <div className="space-y-2">
                    {fileSuccesses.map((success, i) => (
                      <div
                        key={i}
                        className="flex items-start gap-3 p-3 bg-white rounded-md border border-green-200 shadow-sm"
                      >
                        <FileIcon className="h-5 w-5 text-green-500 mt-0.5 flex-shrink-0" />
                        <div className="flex-grow">
                          <div className="text-sm font-medium text-gray-900 mb-1 flex items-center flex-wrap gap-2">
                            {success.file}
                            <Badge
                              className={`bg-green-500 text-xs ${
                                success.wasAwaitingModification
                                  ? "bg-blue-500"
                                  : ""
                              }`}
                            >
                              {success.wasAwaitingModification
                                ? "SE TROUVAIT DANS ATTENTE DE MODIFICATIONS CONSULTANT"
                                : success.addedExtensions
                                ? "EXTENSIONS AJOUTÉES"
                                : "ENREGISTRÉ"}
                            </Badge>
                            {success.pdfBase64 && (
                              <PdfPreviewRenderer
                                pdfBase64={success.pdfBase64}
                                fileName={success.file}
                                iconSize="h-4 w-4"
                                iconColor="text-blue-600"
                              />
                            )}
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-1 text-xs text-gray-600">
                            <div className="flex items-center gap-1">
                              <Calendar className="h-3.5 w-3.5 text-gray-500" />
                              {success.date}
                            </div>
                            <div className="flex items-center gap-1">
                              <User className="h-3.5 w-3.5 text-gray-500" />
                              {success.adherent || "Non identifié"}
                            </div>
                            <div className="flex items-center gap-1">
                              <Building className="h-3.5 w-3.5 text-gray-500" />
                              {success.residency}
                            </div>
                            <div className="flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5 text-gray-500" />
                              {success.localisation}
                            </div>
                          </div>

                          <div className="mt-2 flex items-center gap-2">
                            <div className="flex flex-wrap gap-1">
                              {success.wasAwaitingModification ? (
                                <>
                                  <span className="text-xs text-gray-600 font-medium">
                                    Ce rapport était en attente de modification
                                    et a été remis en traitement
                                  </span>
                                </>
                              ) : success.addedExtensions ? (
                                <>
                                  <span className="text-xs text-gray-600 font-medium">
                                    Extensions ajoutées :
                                  </span>
                                  {renderExtensionBadges(
                                    success.addedExtensions || []
                                  )}
                                </>
                              ) : (
                                renderExtensionBadges(success.extensions || [])
                              )}
                            </div>
                          </div>

                          {success.reserve?.detected ? (
                            <div className="mt-2 flex flex-wrap items-center gap-2">
                              <Badge
                                className={
                                  success.reserve.syncStatus === "synced"
                                    ? "bg-green-600 text-xs"
                                    : "bg-amber-500 text-xs"
                                }
                              >
                                {success.reserve.syncStatus === "synced"
                                  ? `RÉSERVES PRÉ-REMPLIES (${success.reserve.lines})`
                                  : `RÉSERVES À ASSOCIER (${success.reserve.lines})`}
                              </Badge>
                              <span className="text-xs text-gray-600">
                                Prestataire trouvé : {success.reserve.prestataireName || "—"} ·
                                Adhérent trouvé : {success.reserve.adherentName || "—"}
                              </span>
                            </div>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      )}

      {hasErrors && (
        <Accordion
          type="single"
          collapsible
          className="bg-red-50 border border-red-300 rounded-lg"
        >
          <AccordionItem value="errors" className="border-none">
            <AccordionTrigger className="px-4 py-3 hover:no-underline">
              <div className="flex items-center gap-2 text-red-800 font-semibold">
                <AlertOctagon className="h-5 w-5" />
                <span>Erreurs d'enregistrement</span>
                <Badge
                  variant="secondary"
                  className="ml-2 bg-red-100 text-red-800"
                >
                  {Object.keys(groupedErrors).length}
                </Badge>
              </div>
            </AccordionTrigger>
            <AccordionContent>
              <div className="px-4 pb-4">
                <div className="max-h-[400px] overflow-y-auto">
                  <div className="space-y-2">
                    {Object.entries(groupedErrors).map(([fileName, errors]) => {
                      // 1) On regroupe tous les détails
                      const detailsList = errors.map((e) => e.details || {});
                      // 2) Métadonnées depuis le premier détail
                      const {
                        date,
                        adherent,
                        residency,
                        localisation,
                        status,
                      } = detailsList[0];

                      // Vérifier si un pdfBase64 est disponible pour ce fichier
                      const hasPdfBase64 = findPdfBase64(fileName) !== null;

                      return (
                        <div
                          key={fileName}
                          className="flex items-start gap-3 p-3 bg-white rounded-md border border-red-200 shadow-sm"
                        >
                          <FileWarning className="h-5 w-5 text-red-500 mt-0.5 flex-shrink-0" />
                          <div className="flex-grow">
                            {/* En-tête et badges d'état */}
                            <div className="text-sm font-medium text-gray-900 mb-1 flex items-center flex-wrap gap-2">
                              {fileName}
                              {errors.some((e) => e.type === "DUPLICATE") && (
                                <Badge className="bg-amber-500 text-xs">
                                  DOUBLON
                                </Badge>
                              )}

                              {errors.some((e) =>
                                [1, 3].includes(e.details?.documentStatus)
                              ) && (
                                <Badge className="bg-blue-500 text-xs">
                                  DÉJÀ VALIDÉ
                                </Badge>
                              )}
                              {errors.some((e) => e.type === "NOT_FOUND") && (
                                <Badge className="bg-red-500 text-xs">
                                  FICHIER MANQUANT
                                </Badge>
                              )}
                              {errors.some((e) => e.type === "SYSTEM") && (
                                <Badge className="bg-purple-500 text-xs">
                                  SYSTÈME
                                </Badge>
                              )}

                              {/* Aperçu PDF si disponible */}
                              {hasPdfBase64 && (
                                <PdfPreviewRenderer
                                  pdfBase64={findPdfBase64(fileName)}
                                  fileName={fileName}
                                  iconSize="h-4 w-4"
                                  iconColor="text-blue-600"
                                />
                              )}
                            </div>

                            {/* Messages d'erreur avec bouton "Remplacer" */}
                            <div className="space-y-1 pt-1">
                              {errors.map((err, i) => {
                                // On découpe autour de "PDF" ou "Excel"
                                const parts = err.error.split(/(PDF|Excel)/gi);
                                // On déduit l'extension ciblée
                                const ext =
                                  err.details?.conflictingExtensions?.[0] ||
                                  (err.error.toLowerCase().includes("pdf")
                                    ? "pdf"
                                    : "xlsx");

                                return (
                                  <div
                                    key={i}
                                    className="text-xs text-red-600 flex items-center gap-2 flex-wrap"
                                  >
                                    <XCircle className="h-4 w-4 flex-shrink-0" />
                                    <div className="flex items-center gap-1">
                                      {parts.map((part, j) => {
                                        const up = part.toUpperCase();
                                        if (up === "PDF") {
                                          return (
                                            <Badge
                                              key={j}
                                              variant="outline"
                                              className="font-bold bg-red-600 text-white px-1"
                                            >
                                              PDF
                                            </Badge>
                                          );
                                        }
                                        if (up === "EXCEL") {
                                          return (
                                            <Badge
                                              key={j}
                                              variant="outline"
                                              className="font-bold bg-green-600 text-white px-1"
                                            >
                                              EXCEL
                                            </Badge>
                                          );
                                        }
                                        return <span key={j}>{part}</span>;
                                      })}
                                    </div>

                                    {hasPdfBase64 && (
                                      <Button
                                        variant="outline"
                                        size="xs"
                                        className="ml-4 bg-white text-blue-600 hover:bg-blue-50 px-2 py-0.5 rounded"
                                        onClick={() =>
                                          handleReplace(fileName, status, ext)
                                        }
                                        disabled={
                                          processingFiles[`${fileName}-${ext}`]
                                        }
                                      >
                                        {processingFiles[
                                          `${fileName}-${ext}`
                                        ] ? (
                                          <RefreshCw className="h-4 w-4 mr-1 animate-spin" />
                                        ) : (
                                          <RefreshCcw className="h-4 w-4 mr-1" />
                                        )}
                                        {processingFiles[`${fileName}-${ext}`]
                                          ? "En cours..."
                                          : "Remplacer le rapport valide"}
                                      </Button>
                                    )}
                                  </div>
                                );
                              })}
                            </div>

                            {/* Métadonnées (date, adhérent, résidence, localisation) */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-1 text-xs text-gray-600 mt-2">
                              <div className="flex items-center gap-1">
                                <Calendar className="h-3.5 w-3.5 text-gray-500" />
                                {date}
                              </div>
                              <div className="flex items-center gap-1">
                                <User className="h-3.5 w-3.5 text-gray-500" />
                                {adherent || "Non identifié"}
                              </div>
                              <div className="flex items-center gap-1">
                                <Building className="h-3.5 w-3.5 text-gray-500" />
                                {residency}
                              </div>
                              <div className="flex items-center gap-1">
                                <MapPin className="h-3.5 w-3.5 text-gray-500" />
                                {localisation}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      )}
    </div>
  );
};
