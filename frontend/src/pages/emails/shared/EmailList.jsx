import React from "react";
import {
  ChevronDown,
  FileText,
  AlertCircle,
  ChevronUp,
  Loader2,
} from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";

export const EmailList = ({
  loading,
  filteredKeys,
  groupes,
  expandedGroups,
  selectedGroup,
  handleSelectGroup,
  toggleGroupExpand,
  handleSelectItem,
  selectedItems,
  searchTerm,
  isGroupFullySelected,
  isGroupPartial,
  showCheckbox = true,
  onSelect,
}) => {
  console.log(groupes);
  // Variante shared : showCheckbox=false masque les cases (usage lecture seule,
  // ex. vues historique/valides) ; onSelect notifie la sélection d'un item.
  const notifySelect = (id) => {
    if (onSelect) onSelect(id);
  };
  const handleGroupClick = (from, e) => {
    e.stopPropagation();
    handleSelectGroup(from, e);
  };
  const handleItemClick = (from, id, e) => {
    e.stopPropagation();
    if (!selectedGroup || selectedGroup === from) {
      handleSelectItem(from, id, e);
      notifySelect(id);
    }
  };
  const highlightMatch = (text, term) => {
    if (!term || !text) return text;
    const regex = new RegExp(`(${term})`, "gi");
    const parts = text.split(regex);

    return (
      <>
        {parts.map((part, i) =>
          part.toLowerCase() === term.toLowerCase() ? (
            <mark
              key={i}
              className="bg-yellow-200 text-yellow-900 px-0.5 rounded-sm"
            >
              {part}
            </mark>
          ) : (
            part
          )
        )}
      </>
    );
  };

  const formatConsultantName = (name) => {
    return name ? name.replace(/_/g, " ").toUpperCase() : "Consultant inconnu";
  };

  const getExtensionColor = (ext) => {
    const lowerExt = ext.toLowerCase();
    if (lowerExt === "pdf")
      return {
        bg: "bg-red-100",
        text: "text-red-700",
        border: "border-red-200",
      };
    if (lowerExt === "xlsx" || lowerExt === "xls")
      return {
        bg: "bg-green-100",
        text: "text-green-700",
        border: "border-green-200",
      };
    if (lowerExt === "docx" || lowerExt === "doc")
      return {
        bg: "bg-blue-100",
        text: "text-blue-700",
        border: "border-blue-200",
      };
    return {
      bg: "bg-gray-100",
      text: "text-gray-700",
      border: "border-gray-200",
    };
  };

  // Modification de la fonction pour gérer correctement tout réduire/déployer
  const handleToggleAll = () => {
    const allExpanded = Object.values(expandedGroups).every((value) => value);
    // Force toutes les valeurs à true ou false selon l'état actuel
    filteredKeys.forEach((from) => {
      toggleGroupExpand(from, { stopPropagation: () => {} }, !allExpanded);
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <Loader2 className="animate-spin h-6 w-6 text-blue-600 mx-auto mb-3" />
          <p className="text-gray-500">Chargement...</p>
        </div>
      </div>
    );
  }

  if (!filteredKeys || filteredKeys.length === 0) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center p-4">
          <FileText className="h-12 w-12 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500">Aucun rapport trouvé</p>
          <p className="text-sm text-gray-400">
            {searchTerm
              ? "Essayez de modifier votre recherche"
              : "Aucun contenu disponible"}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="p-3">
        <Button
          variant="ghost"
          size="sm"
          onClick={handleToggleAll}
          className="text-blue-600 hover:text-blue-700 font-medium text-sm hover:underline flex items-center"
        >
          {Object.values(expandedGroups).every((value) => value)
            ? "Tout réduire"
            : "Tout déployer"}
        </Button>
      </div>

      <ScrollArea className="h-full">
        <div className="p-3 space-y-2 pb-20">
          {filteredKeys.map((from) => {
            const items = groupes[from] || [];
            const isExpanded = expandedGroups[from];
            const isSelected = isGroupFullySelected(from);
            const isPartial = isGroupPartial(from);

            return (
              <div
                key={from}
                className={`border rounded-lg overflow-hidden transition w-full ${
                  selectedGroup && selectedGroup !== from
                    ? "border-red-200 bg-red-100/50 opacity-70"
                    : selectedGroup === from
                    ? "border-emerald-300 shadow-md"
                    : "border-gray-200 bg-white hover:border-blue-300"
                }`}
              >
                <div
                  className="flex items-center gap-3 p-3 cursor-pointer"
                  onClick={(e) => toggleGroupExpand(from, e)}
                >
                  {/* Checkbox */}
                  {showCheckbox && (
                  <div
                    className="flex-shrink-0"
                    onClick={(e) => handleGroupClick(from, e)}
                  >
                    <Checkbox
                      checked={isSelected}
                      disabled={selectedGroup && selectedGroup !== from}
                      className={`h-4 w-4 rounded border-2
                        ${
                          selectedGroup && selectedGroup !== from
                            ? "border-red-300 data-[state=checked]:bg-red-400 data-[state=checked]:border-red-400"
                            : isPartial
                            ? "border-slate-400 data-[state=checked]:bg-emerald-500/50 data-[state=checked]:border-emerald-500"
                            : "border-slate-400 data-[state=checked]:bg-emerald-500 data-[state=checked]:border-emerald-500"
                        }
                        focus:ring-0 focus-visible:ring-0 focus:ring-offset-0
                        hover:border-emerald-500 transition-colors`}
                    />
                  </div>
                  )}

                  {/* Flèche d'expansion */}
                  <div className="flex-shrink-0 text-gray-400">
                    {isExpanded ? (
                      <ChevronUp className="h-5 w-5" />
                    ) : (
                      <ChevronDown className="h-5 w-5" />
                    )}
                  </div>

                  {/* Informations du groupe */}
                  <div className="flex-grow min-w-0 overflow-hidden">
                    <h3 className="font-medium text-base truncate">
                      {highlightMatch(formatConsultantName(from), searchTerm)}
                    </h3>
                    <p className="text-sm text-gray-500">
                      {items.length} rapport{items.length > 1 ? "s" : ""}
                    </p>
                  </div>

                  <Badge className="flex-shrink-0 bg-blue-600 text-white hover:bg-blue-700">
                    {items.length}
                  </Badge>
                </div>

                {/* Liste des rapports du groupe */}
                {isExpanded && (
                  <div className="border-t border-gray-100 bg-slate-50/50 px-3 pb-3 pt-1 space-y-2">
                    {items.map((item) => {
                      const isItemSelected = selectedItems.includes(item._id);
                      const hasErrors = item.errors && item.errors.length > 0;

                      return (
                        <div
                          key={item._id}
                          className={`flex items-start gap-3 p-2 border rounded transition-colors w-full ${
                            isItemSelected
                              ? "bg-emerald-50 border-emerald-200"
                              : selectedGroup && selectedGroup !== from
                              ? "bg-red-100/70 border-red-200"
                              : "bg-white border-slate-200 hover:border-emerald-200"
                          }`}
                        >
                          {showCheckbox && (
                          <div
                            className="mt-1 flex-shrink-0"
                            onClick={(e) => handleItemClick(from, item._id, e)}
                          >
                            <Checkbox
                              checked={isItemSelected}
                              disabled={selectedGroup && selectedGroup !== from}
                              className={`h-4 w-4 rounded border-2
                                ${
                                  selectedGroup && selectedGroup !== from
                                    ? "border-red-300 data-[state=checked]:bg-red-400 data-[state=checked]:border-red-400"
                                    : "border-slate-400 data-[state=checked]:bg-emerald-500 data-[state=checked]:border-emerald-500"
                                }
                                focus:ring-0 focus-visible:ring-0 focus:ring-offset-0
                                hover:border-emerald-500 transition-colors`}
                            />
                          </div>
                          )}

                          <div className="flex-grow min-w-0 overflow-hidden">
                            <div className="flex flex-col space-y-2">
                              {/* Extensions avec style amélioré */}
                              {(item.extensions || []).length > 0 && (
                                <div className="flex flex-wrap gap-1.5">
                                  {(item.extensions || []).map((ext) => {
                                    const colors = getExtensionColor(ext);
                                    return (
                                      <Badge
                                        key={ext}
                                        variant="outline"
                                        className={`text-xs ${colors.bg} ${colors.text} border ${colors.border} font-medium`}
                                      >
                                        {ext.toUpperCase()}
                                      </Badge>
                                    );
                                  })}
                                </div>
                              )}

                              {/* Nom du rapport - avec style plus sobre et retour à la ligne forcé */}
                              <div className="font-medium text-sm break-words max-w-full">
                                {highlightMatch(item.name || "", searchTerm)}
                              </div>

                              {/* Affichage des erreurs avec max-width et retour à la ligne */}
                              {hasErrors && (
                                <div className="mt-1 max-w-[350px]">
                                  <div className="text-xs font-medium text-red-600 mb-1 flex items-center gap-1">
                                    <AlertCircle className="h-3 w-3 flex-shrink-0" />
                                    <span className="truncate">
                                      Erreurs détectées:
                                    </span>
                                  </div>
                                  <div className="space-y-1">
                                    {item.errors.map((error, index) => (
                                      <div
                                        key={index}
                                        className="text-xs bg-red-50 border border-red-100 p-1.5 rounded text-red-800 break-words max-w-full"
                                      >
                                        {highlightMatch(error, searchTerm)}
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </ScrollArea>
    </div>
  );
};
