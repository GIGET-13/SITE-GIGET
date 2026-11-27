import React, { useState, useMemo, useEffect } from "react";
import {
  Mail,
  Search,
  Users,
  User,
  X,
  UserCheck,
  Building,
  Wrench,
  Crown,
  Briefcase,
  Target,
  Lock,
  BookOpen,
  Filter,
} from "lucide-react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Command, CommandInput } from "@/components/ui/command";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";

const ROLES_ORDER = [
  "Administrateur",
  "Consultant",
  "Adhérent",
  "Prestataire",
  "Sous-Prestataire",
  "Plomberie",
];

const ROLE_ICONS = {
  Administrateur: Crown,
  Consultant: Briefcase,
  Adhérent: UserCheck,
  Prestataire: Building,
  "Sous-Prestataire": Users,
  Plomberie: Wrench,
};

export const EmailSelector = ({
  emailsByRole,
  selectedTo,
  selectedCc,
  onChangeTo,
  onChangeCc,
  targetUser,
}) => {
  const [search, setSearch] = useState("");
  const [usernameFilter, setUsernameFilter] = useState("");
  const [activeRole, setActiveRole] = useState("Adhérent");
  const [openAccordions, setOpenAccordions] = useState(new Set());

  const formatUsername = (username) => {
    return username.replace(/_/g, " ").toUpperCase();
  };

  const highlightText = (text, term) => {
    if (!term) return text;
    const parts = text.split(new RegExp(`(${term})`, "gi"));
    return parts.map((part, i) =>
      part.toLowerCase() === term.toLowerCase() ? (
        <mark key={i} className="bg-yellow-200 px-1 rounded">
          {part}
        </mark>
      ) : (
        part
      )
    );
  };

  const toggleEmail = (email, field) => {
    // Logique simplifiée - pas de restrictions spéciales
    const isInTo = selectedTo.includes(email);
    const isInCc = selectedCc.includes(email);

    // Logique de basculement
    if (field === "to") {
      if (isInTo) {
        onChangeTo(selectedTo.filter((e) => e !== email));
      } else {
        if (isInCc) {
          onChangeCc(selectedCc.filter((e) => e !== email));
        }
        if (!selectedTo.includes(email)) {
          onChangeTo([...selectedTo, email]);
        }
      }
    } else if (field === "cc") {
      if (isInCc) {
        onChangeCc(selectedCc.filter((e) => e !== email));
      } else {
        if (isInTo) {
          onChangeTo(selectedTo.filter((e) => e !== email));
        }
        if (!selectedCc.includes(email)) {
          onChangeCc([...selectedCc, email]);
        }
      }
    }
  };

  const getEmailStatus = (email) => {
    if (selectedTo.includes(email)) return "to";
    if (selectedCc.includes(email)) return "cc";
    return "none";
  };

  const getSelectedEmailsCount = (user) => {
    return user.emails.filter(
      (email) => selectedTo.includes(email) || selectedCc.includes(email)
    ).length;
  };

  const isTargetUser = (username) => {
    return (
      username.replace(/_/g, " ").toUpperCase() ===
      targetUser?.replace(/_/g, " ").toUpperCase()
    );
  };

  const removeFromTo = (email) => {
    onChangeTo(selectedTo.filter((e) => e !== email));
  };

  const removeFromCc = (email) => {
    onChangeCc(selectedCc.filter((e) => e !== email));
  };

  // Auto-sélectionner l'email principal du consultant
  useEffect(() => {
    if (targetUser && emailsByRole["Consultant"]) {
      const consultantUsers = emailsByRole["Consultant"];
      const targetUserData = consultantUsers.find(
        (user) => formatUsername(user.username) === formatUsername(targetUser)
      );

      if (targetUserData && targetUserData.emails.length > 0) {
        const mainEmail = targetUserData.emails[0];
        // Ajouter automatiquement l'email principal dans "À" s'il n'y est pas déjà
        if (
          !selectedTo.includes(mainEmail) &&
          !selectedCc.includes(mainEmail)
        ) {
          onChangeTo([...selectedTo, mainEmail]);
        }
      }
    }
  }, [targetUser, emailsByRole, selectedTo, selectedCc, onChangeTo]);

  /*** FILTRAGE PAR RÔLE ET PAR RECHERCHE DANS LA LISTE PRINCIPALE ***/
  const filteredUsers = useMemo(() => {
    if (!emailsByRole[activeRole]) return [];
    const emailTerm = search.trim().toLowerCase();
    const usernameTerm = usernameFilter.trim().toLowerCase();

    return emailsByRole[activeRole]
      .map((user) => ({
        ...user,
        formattedUsername: formatUsername(user.username),
        emails: user.emails.filter(
          (email) =>
            email.toLowerCase().includes(emailTerm) ||
            user.username.toLowerCase().includes(emailTerm)
        ),
      }))
      .filter((user) => {
        const hasMatchingEmails = user.emails.length > 0;
        const hasMatchingUsername =
          usernameTerm === "" ||
          user.formattedUsername.toLowerCase().includes(usernameTerm);
        return hasMatchingEmails && hasMatchingUsername;
      });
  }, [emailsByRole, activeRole, search, usernameFilter]);

  /*** RECHERCHE GLOBALE (TOUS RÔLES) ***/
  const allFilteredEmails = useMemo(() => {
    if (!search.trim()) return [];
    const term = search.trim().toLowerCase();
    const userMap = new Map();

    ROLES_ORDER.forEach((role) => {
      if (emailsByRole[role]) {
        emailsByRole[role].forEach((user) => {
          const matchingEmails = user.emails.filter((email) =>
            email.toLowerCase().includes(term)
          );
          const usernameMatches = user.username.toLowerCase().includes(term);

          if (matchingEmails.length > 0 || usernameMatches) {
            userMap.set(user._id, {
              userId: user._id,
              role,
              username: user.username,
              formattedUsername: formatUsername(user.username),
              emails: matchingEmails, // uniquement les emails qui correspondent
            });
          }
        });
      }
    });

    return Array.from(userMap.values());
  }, [emailsByRole, search]);

  /*** LISTE DES USERNAMES UNIQUES POUR LE SELECT, TRI ALPHABÉTIQUE ***/
  const uniqueUsernames = useMemo(() => {
    if (!emailsByRole[activeRole]) return [];
    return [
      ...new Set(
        emailsByRole[activeRole].map((user) => formatUsername(user.username))
      ),
    ].sort((a, b) => a.localeCompare(b));
  }, [emailsByRole, activeRole]);

  /*** TRI DES UTILISATEURS FILTRÉS PAR ORDRE ALPHABÉTIQUE, EN METTANT D’ABORD TARGET ET CEUX AYANT DES EMAILS SÉLECTIONNÉS ***/
  const sortedFilteredUsers = useMemo(() => {
    if (!filteredUsers.length) return [];
    return [...filteredUsers].sort((a, b) => {
      if (isTargetUser(a.username)) return -1;
      if (isTargetUser(b.username)) return 1;

      const aCount = getSelectedEmailsCount(a);
      const bCount = getSelectedEmailsCount(b);
      if (aCount > 0 && bCount === 0) return -1;
      if (aCount === 0 && bCount > 0) return 1;

      return a.username.localeCompare(b.username);
    });
  }, [filteredUsers, selectedTo, selectedCc, targetUser]);

  /*** OUVRIR LES ACCORDÉONS QUI CONTIENENT LE TERME DE RECHERCHE ***/
  useEffect(() => {
    if (search.trim()) {
      // Pour chaque résultat global, on ouvre son accordéon
      const allIds = new Set();
      allFilteredEmails.forEach((result) => {
        allIds.add(result.userId);
      });
      setOpenAccordions(allIds);
    } else {
      // Si la recherche est vide, on ferme tous les accordéons
      setOpenAccordions(new Set());
    }
  }, [allFilteredEmails, search]);

  /*** SI ON A UN TARGETUSER, ON L’OUVRE PAR DÉFAUT DANS LA LISTE PRINCIPALE ***/
  useEffect(() => {
    if (!search.trim() && targetUser) {
      const targetUserData = filteredUsers.find((user) =>
        isTargetUser(user.username)
      );
      if (targetUserData) {
        setOpenAccordions(new Set([targetUserData._id]));
      }
    }
  }, [targetUser, filteredUsers, search]);

  const toggleAccordion = (userId) => {
    setOpenAccordions((prev) => {
      const updated = new Set(prev);
      if (updated.has(userId)) {
        updated.delete(userId);
      } else {
        updated.add(userId);
      }
      return new Set(updated);
    });
  };

  // Fonction modifiée pour gérer le changement de rôle et réinitialiser les filtres
  const handleRoleChange = (role) => {
    setActiveRole(role);
    // Réinitialisation des filtres de recherche
    setSearch("");
    setUsernameFilter("");
    // Réinitialisation des accordéons si nécessaire
    setOpenAccordions(new Set());
  };

  return (
    <div className="flex flex-col h-full">
      <div className="space-y-4 p-4">
        {/* En-tête amélioré */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <BookOpen className="h-6 w-6 text-blue-600" />
            <div>
              <h2 className="text-xl font-semibold text-slate-800">
                Annuaire des Contacts
              </h2>
              <p className="text-sm text-slate-500">
                Gérez les destinataires de votre email
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge
              variant="outline"
              className="bg-green-50 text-green-700 gap-1"
            >
              <Mail className="h-3 w-3" />
              À: {selectedTo.length}
            </Badge>
            <Badge variant="outline" className="bg-blue-50 text-blue-700 gap-1">
              <Users className="h-3 w-3" />
              Cc: {selectedCc.length}
            </Badge>
          </div>
        </div>

        {/* Navigation des rôles améliorée */}
        <ScrollArea className="w-full" orientation="horizontal">
          <div className="flex gap-2 pb-4">
            {ROLES_ORDER.map((role) => {
              const Icon = ROLE_ICONS[role];
              const isActive = activeRole === role;
              const usersInRole = emailsByRole[role] || [];
              const toCount = usersInRole.reduce(
                (acc, user) =>
                  acc +
                  user.emails.filter((email) => selectedTo.includes(email))
                    .length,
                0
              );
              const ccCount = usersInRole.reduce(
                (acc, user) =>
                  acc +
                  user.emails.filter((email) => selectedCc.includes(email))
                    .length,
                0
              );

              return (
                <button
                  key={role}
                  onClick={() => handleRoleChange(role)}
                  className={`
                    relative flex items-center gap-2 px-4 py-2 rounded-lg border transition-all duration-200
                    ${
                      isActive
                        ? "bg-blue-600 text-white border-blue-700 shadow-md"
                        : "border-gray-200 hover:border-blue-300 bg-white text-gray-700 hover:bg-blue-50"
                    }
                  `}
                >
                  <Icon
                    className={`h-4 w-4 ${
                      isActive ? "text-white" : "text-gray-500"
                    }`}
                  />
                  <span className="font-medium whitespace-nowrap">{role}</span>
                  {(toCount > 0 || ccCount > 0) && (
                    <div className="flex items-center gap-1">
                      {toCount > 0 && (
                        <Badge
                          variant="secondary"
                          className="bg-green-100 text-green-700"
                        >
                          {toCount}
                        </Badge>
                      )}
                      {ccCount > 0 && (
                        <Badge
                          variant="secondary"
                          className="bg-blue-100 text-blue-700"
                        >
                          {ccCount}
                        </Badge>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </ScrollArea>

        {/* Barre de recherche améliorée */}
        <div className="grid grid-cols-2 gap-4">
          <Command className="rounded-lg border shadow-sm">
            <CommandInput
              placeholder="Rechercher par nom ou email..."
              value={search}
              onValueChange={setSearch}
              className="h-10"
            />
          </Command>

          <div className="relative">
            <div className="absolute left-3 top-1/2 transform -translate-y-1/2">
              <Filter className="h-4 w-4 text-gray-400" />
            </div>
            <select
              value={usernameFilter}
              onChange={(e) => setUsernameFilter(e.target.value)}
              className="w-full pl-10 pr-8 h-10 border rounded-lg border-input bg-background text-sm focus:ring-2 focus:ring-blue-100"
            >
              <option value="">Tous les utilisateurs</option>
              {uniqueUsernames.map((username) => (
                <option key={username} value={username}>
                  {username}
                </option>
              ))}
            </select>
            <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 pointer-events-none h-4 w-4" />
          </div>
        </div>
      </div>

      {/* Contenu principal */}
      <div className="flex-1 min-h-0 grid lg:grid-cols-4 gap-4 p-4">
        {/* Colonne principale : liste des utilisateurs */}
        <div className="lg:col-span-3 flex flex-col min-h-0">
          <div className="border border-gray-200 rounded-md bg-white flex flex-col h-full">
            <div className="p-4 flex-shrink-0">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {React.createElement(ROLE_ICONS[activeRole], {
                    className: "h-5 w-5 text-gray-600",
                  })}
                  <h3 className="text-lg font-semibold text-gray-800">
                    {activeRole}
                  </h3>
                  <span className="px-2 py-1 bg-white border border-gray-200 rounded text-xs">
                    {filteredUsers.length} utilisateur
                    {filteredUsers.length !== 1 ? "s" : ""}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto">
              <div className="p-4 space-y-3">
                {/* Résultats de recherche globale */}
                {search && allFilteredEmails.length > 0 && (
                  <div className="mb-4 p-3 bg-yellow-50 border border-yellow-200 rounded-md">
                    <h4 className="font-medium text-yellow-800 mb-2 flex items-center gap-2 text-sm">
                      <Search className="h-4 w-4" />
                      Résultats globaux ({allFilteredEmails.length})
                    </h4>
                    <div className="grid gap-2">
                      {allFilteredEmails.map((result) => (
                        <div
                          key={result.userId}
                          className="border rounded-md bg-white"
                        >
                          <button
                            onClick={() => toggleAccordion(result.userId)}
                            className="w-full flex items-center justify-between p-2 text-left"
                          >
                            <div className="flex items-center gap-2">
                              <span className="text-gray-500">
                                {/* Toujours afficher l'icône ouvert/fermé */}
                                {openAccordions.has(result.userId) ? (
                                  <ChevronDown className="h-4 w-4" />
                                ) : (
                                  <ChevronRight className="h-4 w-4" />
                                )}
                              </span>
                              <div>
                                <div className="font-medium">
                                  {highlightText(
                                    result.formattedUsername,
                                    search.trim()
                                  )}
                                </div>
                                <div className="text-xs text-gray-500">
                                  {result.role}
                                </div>
                              </div>
                            </div>
                            <span className="text-xs text-gray-500">
                              {result.emails.length} email(s)
                            </span>
                          </button>
                          {openAccordions.has(result.userId) && (
                            <div className="border-t p-2 space-y-1">
                              {result.emails.map((email) => (
                                <div
                                  key={email}
                                  className="flex items-center justify-between py-1 px-2 text-sm"
                                >
                                  <span className="font-mono text-xs">
                                    {highlightText(email, search.trim())}
                                  </span>
                                  <div className="flex gap-1">
                                    <button
                                      onClick={() => toggleEmail(email, "to")}
                                      className={`h-6 px-2 text-xs rounded border transition-all ${
                                        getEmailStatus(email) === "to"
                                          ? "bg-blue-600 hover:bg-blue-700 text-white border-blue-600"
                                          : "hover:bg-gray-100 border-gray-300 bg-white"
                                      }`}
                                    >
                                      À
                                    </button>
                                    <button
                                      onClick={() => toggleEmail(email, "cc")}
                                      className={`h-6 px-2 text-xs rounded border transition-all ${
                                        getEmailStatus(email) === "cc"
                                          ? "bg-blue-600 hover:bg-blue-700 text-white border-blue-600"
                                          : "hover:bg-gray-100 border-gray-300 bg-white"
                                      }`}
                                    >
                                      CC
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                    <div className="border-t border-yellow-200 my-3"></div>
                  </div>
                )}

                {/* Si aucun utilisateur trouvé dans la liste principale */}
                {filteredUsers.length === 0 ? (
                  <div className="text-center py-8">
                    <User className="h-10 w-10 text-gray-300 mx-auto mb-3" />
                    <p className="text-gray-500">Aucun utilisateur trouvé</p>
                    <p className="text-gray-400 text-sm">
                      Modifiez vos critères de recherche
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {sortedFilteredUsers.map((user) => (
                      <div
                        key={user._id}
                        className={`border rounded-md transition-colors mb-2 ${
                          isTargetUser(user.username)
                            ? "border-blue-300 bg-blue-50/50 shadow-sm"
                            : "border-gray-200 bg-white"
                        } ${
                          getSelectedEmailsCount(user) > 0 ? "bg-blue-50" : ""
                        }`}
                      >
                        <button
                          onClick={() => toggleAccordion(user._id)}
                          className="w-full flex items-center justify-between p-3 text-left relative"
                        >
                          <div className="flex items-center gap-2">
                            <div
                              className={`w-8 h-8 rounded-full flex items-center justify-center ${
                                isTargetUser(user.username)
                                  ? "bg-blue-100"
                                  : "bg-gray-100"
                              }`}
                            >
                              {isTargetUser(user.username) ? (
                                <Target className="h-4 w-4 text-blue-600" />
                              ) : openAccordions.has(user._id) ? (
                                <ChevronDown className="h-4 w-4 text-gray-500" />
                              ) : (
                                <ChevronRight className="h-4 w-4 text-gray-500" />
                              )}
                            </div>
                            <div>
                              <h4
                                className={`font-medium text-sm flex items-center gap-2 ${
                                  isTargetUser(user.username)
                                    ? "text-blue-700"
                                    : ""
                                }`}
                              >
                                {highlightText(
                                  user.formattedUsername,
                                  usernameFilter.trim()
                                )}
                                {isTargetUser(user.username) && (
                                  <span className="text-xs bg-white text-blue-700 px-2 py-0.5 rounded-full border border-blue-300">
                                    Destinataire principal
                                  </span>
                                )}
                              </h4>
                              <p className="text-xs text-gray-500">
                                {user.emails.length} email
                                {user.emails.length > 1 ? "s" : ""}
                              </p>
                            </div>
                          </div>
                          {getSelectedEmailsCount(user) > 0 && (
                            <div className="flex items-center gap-2">
                              {user.emails.some((e) =>
                                selectedTo.includes(e)
                              ) && (
                                <span className="px-2 py-0.5 text-xs bg-emerald-100 text-emerald-700 rounded-full flex items-center gap-1">
                                  <Mail className="h-3 w-3" />
                                  {
                                    user.emails.filter((e) =>
                                      selectedTo.includes(e)
                                    ).length
                                  }
                                </span>
                              )}
                              {user.emails.some((e) =>
                                selectedCc.includes(e)
                              ) && (
                                <span className="px-2 py-0.5 text-xs bg-blue-100 text-blue-700 rounded-full flex items-center gap-1">
                                  <Users className="h-3 w-3" />
                                  {
                                    user.emails.filter((e) =>
                                      selectedCc.includes(e)
                                    ).length
                                  }
                                </span>
                              )}
                            </div>
                          )}
                        </button>
                        {openAccordions.has(user._id) && (
                          <div className="border-t">
                            <div className="p-3 space-y-1">
                              {user.emails.map((email) => {
                                const status = getEmailStatus(email);
                                return (
                                  <div
                                    key={email}
                                    className={`flex items-center justify-between p-2 rounded transition-colors ${
                                      status !== "none"
                                        ? "bg-blue-50"
                                        : "bg-gray-50 hover:bg-gray-100"
                                    }`}
                                  >
                                    <div className="flex items-center gap-2 flex-1 min-w-0">
                                      <Mail className="h-3 w-3 text-gray-400 flex-shrink-0" />
                                      <span className="font-mono text-xs truncate">
                                        {email}
                                      </span>
                                      {status !== "none" && (
                                        <span
                                          className={`text-xs px-2 py-0.5 rounded-full flex items-center gap-1 ${
                                            status === "to"
                                              ? "bg-emerald-100 text-emerald-700"
                                              : "bg-blue-100 text-blue-700"
                                          }`}
                                        >
                                          {status === "to" ? "À" : "CC"}
                                          <button
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              status === "to"
                                                ? removeFromTo(email)
                                                : removeFromCc(email);
                                            }}
                                            className="ml-1 hover:text-red-500"
                                          >
                                            <X className="h-3 w-3" />
                                          </button>
                                        </span>
                                      )}
                                    </div>
                                    <div className="flex gap-1 ml-2">
                                      <button
                                        onClick={() => toggleEmail(email, "to")}
                                        className={`h-6 px-2 text-xs rounded border transition-all ${
                                          status === "to"
                                            ? "bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600"
                                            : "hover:bg-gray-100 border-gray-300 bg-white"
                                        }`}
                                      >
                                        À
                                      </button>
                                      <button
                                        onClick={() => toggleEmail(email, "cc")}
                                        className={`h-6 px-2 text-xs rounded border transition-all ${
                                          status === "cc"
                                            ? "bg-blue-600 hover:bg-blue-700 text-white border-blue-600"
                                            : "hover:bg-gray-100 border-gray-300 bg-white"
                                        }`}
                                      >
                                        CC
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Colonne de droite : Emails sélectionnés */}
        <div className="lg:col-span-1">
          <div className="border border-gray-200 bg-white rounded-md h-full flex flex-col">
            <div className="p-4 flex-shrink-0">
              <h3 className="font-semibold text-gray-800">Sélection</h3>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              <div className="space-y-4">
                {selectedTo.length > 0 && (
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <Mail className="h-4 w-4 text-gray-600" />
                      <span className="font-medium text-gray-800 text-sm">
                        À ({selectedTo.length})
                      </span>
                    </div>
                    <div className="space-y-1">
                      {selectedTo.map((email) => (
                        <div
                          key={email}
                          className="flex items-center justify-between p-2 bg-gray-50 rounded text-xs"
                        >
                          <span className="font-mono truncate flex-1 mr-2">
                            {email}
                          </span>
                          <button
                            onClick={() => removeFromTo(email)}
                            className="h-5 w-5 flex items-center justify-center hover:bg-red-100 text-red-600 rounded"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {selectedCc.length > 0 && (
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <Users className="h-4 w-4 text-gray-600" />
                      <span className="font-medium text-gray-800 text-sm">
                        CC ({selectedCc.length})
                      </span>
                    </div>
                    <div className="space-y-1">
                      {selectedCc.map((email) => (
                        <div
                          key={email}
                          className="flex items-center justify-between p-2 bg-gray-50 rounded text-xs"
                        >
                          <span className="font-mono truncate flex-1 mr-2">
                            {email}
                          </span>
                          <button
                            onClick={() => removeFromCc(email)}
                            className="h-5 w-5 flex items-center justify-center hover:bg-red-100 text-red-600 rounded"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {selectedTo.length === 0 && selectedCc.length === 0 && (
                  <div className="text-center py-8">
                    <Mail className="h-8 w-8 text-gray-300 mx-auto mb-2" />
                    <p className="text-gray-500 text-sm">Aucune sélection</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
