import React, { useState, useCallback } from "react";
import { EmailToolbar } from "./shared/EmailToolbar";
import { EmailList } from "./shared/EmailList";
import { EmailPreview } from "./shared/EmailPreview";
import useAuthUser from "react-auth-kit/hooks/useAuthUser";
import { Mailbox } from "lucide-react";
import { useRapports } from "./shared/hooks/useRapports";
import { useGroupesSelection } from "./shared/hooks/useGroupesSelection";
import { resolveAuthUser } from "@/utils/auth-kit";

export const EmailsModificationsConsultant = () => {
  const auth = resolveAuthUser(useAuthUser());
  const userId = auth?._id;
  const [searchTerm, setSearchTerm] = useState("");

  const { rapports, loading, refetch } = useRapports(userId, 7);
  const {
    groupes,
    selectedGroup,
    selectedItems,
    expandedGroups,
    handleSelectGroup,
    handleSelectItem,
    toggleGroupExpand,
    isGroupFullySelected,
    isGroupPartial,
    setSelectedItems,
    setSelectedGroup,
  } = useGroupesSelection(rapports);
  console.log(groupes);

  // Gestionnaire de succès d'envoi d'email modifié
  const handleEmailSuccess = useCallback(async () => {
    try {
      // 1. Refetch les rapports
      await refetch();
      // 2. Reset la sélection
      setSelectedItems([]);
      setSelectedGroup(null);
    } catch (error) {
      console.error("Erreur lors du rechargement:", error);
    }
  }, [refetch, setSelectedItems, setSelectedGroup]);

  // Filtrage par recherche - maintenant sur from et d'autres champs incluant les erreurs
  const filteredKeys = Object.keys(groupes).filter((from) => {
    const term = searchTerm.toLowerCase();
    if (from.toLowerCase().includes(term)) return true;
    return groupes[from].some(
      (r) =>
        [r.name, r.to, r.residency, r.localisation]
          .filter(Boolean)
          .some((field) => field.toLowerCase().includes(term)) ||
        (r.extensions || []).some((ext) => ext.toLowerCase().includes(term)) ||
        // Recherche dans les erreurs
        (r.errors || []).some((err) => err.toLowerCase().includes(term))
    );
  });

  // Affichage pendant le chargement
  if (loading) {
    return (
      <div className="flex flex-col h-screen bg-gray-100">
        <header className="p-4 bg-white border-b">
          <h1 className="text-xl font-bold">Emails Erreurs Consultants</h1>
        </header>
        <div className="flex-grow flex items-center justify-center">
          <div className="text-center">
            <div className="animate-spin h-8 w-8 border-4 border-blue-600 border-t-transparent rounded-full mx-auto mb-4"></div>
            <p className="text-gray-500">Chargement des rapports...</p>
          </div>
        </div>
      </div>
    );
  }

  // Affichage si vide (seulement après chargement)
  if (!loading && (!rapports || rapports.length === 0)) {
    return (
      <div className="flex flex-col h-screen bg-gray-100">
        <header className="p-4 bg-white border-b">
          <h1 className="text-xl font-bold">Emails Erreurs Consultants</h1>
        </header>
        <div className="flex-grow flex items-center justify-center">
          <div className="text-center">
            <Mailbox className="mx-auto h-16 w-16 text-gray-400 mb-4" />
            <h2 className="text-lg">Aucun rapport en attente.</h2>
            <p className="text-gray-500">Tout est à jour.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-gray-100">
      <header className="p-4 bg-white border-b">
        <h1 className="text-xl font-bold">Emails Erreurs Consultants</h1>
      </header>
      <div className="flex flex-1 overflow-hidden p-4">
        <div className="flex w-full h-full gap-4">
          {/* Liste des groupes */}
          <div className="flex flex-col w-full md:w-2/5 lg:w-1/3 bg-white rounded-lg border shadow-md overflow-hidden">
            <EmailToolbar
              searchTerm={searchTerm}
              setSearchTerm={setSearchTerm}
              hideEmailTypeFilter
              hideAdherentFilter
              hideDateFilter
              hideToggleButton
            />
            <div className="flex-1 overflow-hidden">
              <EmailList
                loading={loading}
                filteredKeys={filteredKeys}
                groupes={groupes}
                expandedGroups={expandedGroups}
                selectedGroup={selectedGroup}
                handleSelectGroup={handleSelectGroup}
                toggleGroupExpand={toggleGroupExpand}
                handleSelectItem={handleSelectItem}
                selectedItems={selectedItems}
                searchTerm={searchTerm}
                isGroupFullySelected={isGroupFullySelected}
                isGroupPartial={isGroupPartial}
              />
            </div>
          </div>

          {/* Prévisualisation */}
          <div className="w-full md:w-3/5 lg:w-2/3 bg-white rounded-lg border shadow-md overflow-hidden">
            <EmailPreview
              selectedItems={selectedItems}
              rapports={rapports}
              userId={userId}
              onRefetch={handleEmailSuccess}
              onReset={() => {
                setSelectedItems([]);
                setSelectedGroup(null);
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
