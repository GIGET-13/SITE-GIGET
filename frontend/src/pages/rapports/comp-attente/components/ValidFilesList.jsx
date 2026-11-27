import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Calendar, User, Building, MapPin, FileIcon } from "lucide-react";
import { PdfPreviewRenderer } from "@/components/datatable/renderers/pdf-preview-renderer";
import { renderExtensionBadges } from "../utils/extensionUtils";

export const ValidFilesList = ({
  validFiles,
  selectedFiles,
  allSelected,
  expandedAdherents,
  toggleSelectFile,
  toggleSelectAll,
  toggleSelectByAdherent,
  setExpandedAdherents,
}) => {
  // Grouper les fichiers par adhérent
  const getFilesByAdherent = () => {
    const filesByAdherent = {};
    validFiles.forEach((file) => {
      const adherentKey = file.adherent || "Non identifié";
      if (!filesByAdherent[adherentKey]) {
        filesByAdherent[adherentKey] = [];
      }
      filesByAdherent[adherentKey].push(file);
    });
    return filesByAdherent;
  };

  const filesByAdherent = getFilesByAdherent();
  const adherents = Object.keys(filesByAdherent);

  if (adherents.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center">
        <div className="bg-gray-100 rounded-full p-3 mb-3">
          <FileIcon className="h-6 w-6 text-gray-500" />
        </div>
        <h3 className="text-lg font-medium text-gray-900 mb-2">
          Aucun fichier valide trouvé
        </h3>
        <p className="text-sm text-gray-500 max-w-md">
          Il n'y a actuellement aucun fichier valide à traiter dans AA Site.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4 pt-2">
      <div className="flex items-center mb-4">
        <div className="flex items-center space-x-2">
          <Checkbox
            id="selectAll"
            checked={allSelected}
            onCheckedChange={toggleSelectAll}
            className="ml-1 data-[state=checked]:bg-green-600 data-[state=checked]:border-green-50"
          />
          <label
            htmlFor="selectAll"
            className="text-sm font-medium leading-none"
          >
            Tout sélectionner
          </label>
        </div>
      </div>

      <Accordion
        type="multiple"
        value={Object.keys(expandedAdherents).filter(
          (key) => expandedAdherents[key]
        )}
        onValueChange={(values) => {
          const newExpandedState = {};
          Object.keys(expandedAdherents).forEach((key) => {
            newExpandedState[key] = values.includes(key);
          });
          setExpandedAdherents(newExpandedState);
        }}
        className="space-y-2"
      >
        {adherents.map((adherent) => {
          const files = filesByAdherent[adherent];
          const allAdherentSelected = files.every(
            (file) => selectedFiles[file.name]
          );
          const someAdherentSelected =
            files.some((file) => selectedFiles[file.name]) &&
            !allAdherentSelected;

          return (
            <AccordionItem
              key={adherent}
              value={adherent}
              className="border rounded-lg shadow-sm"
            >
              <AccordionTrigger className="px-4 py-2 hover:no-underline">
                <div className="flex items-center space-x-3 w-full">
                  <Checkbox
                    checked={allAdherentSelected}
                    indeterminate={someAdherentSelected}
                    onCheckedChange={() => toggleSelectByAdherent(adherent)}
                    onClick={(e) => e.stopPropagation()}
                    className="ml-1 data-[state=checked]:bg-green-600 data-[state=checked]:border-green-50"
                  />
                  <div className="flex items-center gap-2 cursor-pointer">
                    <Badge className="h-2 w-2 p-0 rounded-full bg-green-500" />
                    <span className="font-semibold">
                      {adherent} ({files.length})
                    </span>
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent>
                <div className="space-y-3 p-2">
                  {files.map((file, index) => (
                    <Card
                      key={index}
                      className={`p-4 ${
                        selectedFiles[file.name]
                          ? "border-green-500 bg-green-50"
                          : "border-gray-200"
                      }`}
                    >
                      <div className="flex justify-between">
                        <div className="flex items-start gap-3">
                          <div>
                            <Checkbox
                              id={`select-${file.name}`}
                              checked={selectedFiles[file.name] || false}
                              onCheckedChange={() =>
                                toggleSelectFile(file.name)
                              }
                              className="ml-1 data-[state=checked]:bg-green-600 data-[state=checked]:border-green-50"
                            />
                          </div>
                          <div className="flex-grow">
                            <div className="flex items-center gap-2 mb-2">
                              <Badge className="h-2 w-2 p-0 rounded-full bg-green-500" />
                              <h3 className="font-medium text-gray-900">
                                {file.name}
                              </h3>
                              {file.pdfBase64 && (
                                <PdfPreviewRenderer
                                  pdfBase64={file.pdfBase64}
                                  fileName={file.name}
                                  iconSize="h-5 w-5"
                                />
                              )}
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                              <div className="space-y-2">
                                <div className="flex items-center gap-2 text-gray-700">
                                  <Calendar className="h-4 w-4 text-gray-500" />
                                  <span className="font-medium">
                                    Date:
                                  </span>{" "}
                                  {file.date}
                                </div>
                                <div className="flex items-center gap-2 text-gray-700">
                                  <User className="h-4 w-4 text-gray-500" />
                                  <span className="font-medium">
                                    Adhérent:
                                  </span>{" "}
                                  {file.adherent || "Non identifié"}
                                </div>
                                <div className="flex items-center gap-2 text-gray-700">
                                  <span className="font-medium">
                                    Extensions:
                                  </span>
                                  <div className="flex flex-wrap gap-1">
                                    {renderExtensionBadges(file.extensions)}
                                  </div>
                                </div>
                              </div>

                              <div className="space-y-2">
                                <div className="flex items-center gap-2 text-gray-700">
                                  <Building className="h-4 w-4 text-gray-500" />
                                  <span className="font-medium">
                                    Résidence:
                                  </span>{" "}
                                  {file.residency}
                                </div>
                                <div className="flex items-center gap-2 text-gray-700">
                                  <MapPin className="h-4 w-4 text-gray-500" />
                                  <span className="font-medium">
                                    Localisation:
                                  </span>{" "}
                                  {file.localisation}
                                </div>
                                <div className="flex items-center gap-2 text-gray-700">
                                  <User className="h-4 w-4 text-gray-500" />
                                  <span className="font-medium">
                                    Consultant:
                                  </span>{" "}
                                  {file.consultant || "Non identifié"}
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              </AccordionContent>
            </AccordionItem>
          );
        })}
      </Accordion>
    </div>
  );
};
