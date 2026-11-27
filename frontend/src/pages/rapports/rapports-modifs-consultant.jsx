import React, { useState, useEffect } from "react";
import axios from "axios";
import { RapportsPdfRenderer } from "@/components/datatable/renderers/rapports-pdf-renderer";
import useAuthUser from "react-auth-kit/hooks/useAuthUser";
import { resolveAuthUser } from "@/utils/auth-kit";
import { getApiErrorMessage } from "@/utils/api-error";
import {
  format,
  formatDistanceToNow,
  isBefore,
  parseISO,
  isValid,
  parse,
  addDays,
} from "date-fns";
import { fr } from "date-fns/locale";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/components/toast";
import {
  TriangleAlert,
  CheckCircle2,
  Clock,
  Mail,
  Trash2,
  XCircle,
  AlertCircle,
  MailX,
  Calendar,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";

export function RapportsModifsConsultant() {
  const [loaded, setLoaded] = useState(false);
  const [rapports, setRapports] = useState({
    aEnvoyer: [], // status 7
    enAttente: [], // status 8
  });
  const [searchTerm, setSearchTerm] = useState("");
  const auth = resolveAuthUser(useAuthUser());
  const userId = auth?._id;
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [rapportToDeleteId, setRapportToDeleteId] = useState(null);
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState({
    type: "",
    rapportId: null,
  });

  // Nouveaux états pour le dialogue de gestion de la date de relance
  const [relanceDialogOpen, setRelanceDialogOpen] = useState(false);
  const [relanceAction, setRelanceAction] = useState({
    rapportId: null,
    choix: "nouvelle", // "nouvelle" ou "annuler"
    date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // Date par défaut: aujourd'hui + 7 jours
  });

  async function fetchRapports() {
    try {
      const [res7, res8] = await Promise.all([
        axios.get(
          `https://giget.fr/api/rapports/status?status=7&userId=${userId}`
        ),
        axios.get(
          `https://giget.fr/api/rapports/status?status=8&userId=${userId}`
        ),
      ]);

      setRapports({
        aEnvoyer: res7.data,
        enAttente: res8.data,
      });
    } catch (error) {
      console.error("Erreur de chargement des rapports :", error);
      toast.error("Erreur de chargement des rapports");
    } finally {
      setLoaded(true);
    }
  }

  useEffect(() => {
    if (userId) fetchRapports();
  }, [userId]);

  function openDeleteDialog(id) {
    setRapportToDeleteId(id);
    setDeleteDialogOpen(true);
  }

  async function handleConfirmDelete() {
    if (!rapportToDeleteId) return;
    try {
      await axios.delete(
        `https://giget.fr/api/rapports/${rapportToDeleteId}`
      );
      toast.success("Rapport supprimé avec succès");
      fetchRapports();
    } catch (error) {
      console.error("Erreur de suppression :", error);
      toast.error("Impossible de supprimer le rapport");
    } finally {
      setDeleteDialogOpen(false);
      setRapportToDeleteId(null);
    }
  }

  function openConfirmDialog(type, rapportId) {
    setConfirmAction({ type, rapportId });
    setConfirmDialogOpen(true);
  }

  // Nouvelle fonction pour ouvrir le dialogue de gestion de la date de relance
  function openRelanceDialog(rapportId) {
    setRelanceAction({
      rapportId,
      choix: "nouvelle",
      date: addDays(new Date(), 7), // Date par défaut: aujourd'hui + 7 jours
    });
    setRelanceDialogOpen(true);
  }

  // Fonction pour gérer la soumission du dialogue de relance
  async function handleRelanceSubmit() {
    const { rapportId, choix, date } = relanceAction;

    if (!rapportId) return;

    try {
      if (choix === "annuler") {
        // Suppression de la date de relance
        await axios.post(`https://giget.fr/api/rapports/${rapportId}/relance`, {
          date_relance_email: null,
        });
        toast.success("La relance a été annulée avec succès");
      } else {
        // Définition d'une nouvelle date de relance
        await axios.post(`https://giget.fr/api/rapports/${rapportId}/relance`, {
          date_relance_email: date.toISOString(),
        });
        toast.success("La date de relance a été mise à jour avec succès");
      }

      // Recharger les données pour mettre à jour l'interface
      fetchRapports();
    } catch (error) {
      console.error("Erreur lors de la modification de la relance :", error);
      toast.error(
        `Impossible de modifier la relance : ${getApiErrorMessage(error) || error.message}`
      );
    } finally {
      setRelanceDialogOpen(false);
      setRelanceAction({
        rapportId: null,
        choix: "nouvelle",
        date: addDays(new Date(), 7),
      });
    }
  }

  async function handleConfirmAction() {
    const { type, rapportId } = confirmAction;

    if (!rapportId) return;

    try {
      if (type === "relance") {
        await axios.post(`https://giget.fr/api/rapports/${rapportId}/relance/send`);
        toast.success("Relance envoyée avec succès");
      }
      fetchRapports();
    } catch (error) {
      console.error("Erreur lors de l'envoi de la relance:", error);
      toast.error(
        `Impossible d'envoyer la relance: ${getApiErrorMessage(error) || error.message}`
      );
    } finally {
      setConfirmDialogOpen(false);
      setConfirmAction({ type: "", rapportId: null });
    }
  }

  const parseDate = (dateString) => {
    if (!dateString) return null;

    try {
      // Essayer d'abord de parser comme ISO string (format de la BDD)
      let date = parseISO(dateString);

      // Si ce n'est pas valide, essayer de parser comme DD/MM/YYYY
      if (!isValid(date)) {
        date = parse(dateString, "dd/MM/yyyy", new Date());
      }

      // Si toujours pas valide, essayer comme YYYY-MM-DD
      if (!isValid(date)) {
        date = parse(dateString, "yyyy-MM-dd", new Date());
      }

      return isValid(date) ? date : null;
    } catch (error) {
      console.error("Erreur de parsing de la date:", dateString, error);
      return null;
    }
  };

  const shouldRelance = (rapport) => {
    if (!rapport.date_relance_email) return false;

    try {
      const relanceDate = parseDate(rapport.date_relance_email);
      if (!relanceDate) return false;

      return isBefore(relanceDate, new Date());
    } catch (error) {
      console.error(
        "Erreur lors de la vérification de la relance:",
        rapport.date_relance_email,
        error
      );
      return false;
    }
  };

  const formatRelanceInfo = (rapport) => {
    if (!rapport.date_relance_email) return null;

    try {
      const relanceDate = parseDate(rapport.date_relance_email);

      if (!relanceDate) {
        console.warn(
          "Date de relance non valide après tentatives de parsing:",
          rapport.date_relance_email
        );
        return {
          text: "Date de relance non disponible",
          isPast: false,
        };
      }

      const isPast = isBefore(relanceDate, new Date());

      if (isPast) {
        const timeAgo = formatDistanceToNow(relanceDate, {
          locale: fr,
          addSuffix: true,
        });
        return {
          text: `Relance prévue dépassée le ${format(
            relanceDate,
            "dd/MM/yyyy"
          )} (${timeAgo})`,
          isPast: true,
        };
      } else {
        const timeToGo = formatDistanceToNow(relanceDate, { locale: fr });
        return {
          text: `Relance prévue le ${format(
            relanceDate,
            "dd/MM/yyyy"
          )} (dans ${timeToGo})`,
          isPast: false,
        };
      }
    } catch (error) {
      console.error(
        "Erreur lors du formatage de la date de relance:",
        rapport.date_relance_email,
        error
      );
      return {
        text: "Date de relance non disponible",
        isPast: false,
      };
    }
  };

  const formatEmailDate = (dateString) => {
    if (!dateString) return null;

    try {
      const emailDate = parseDate(dateString);

      if (!emailDate) {
        console.warn(
          "Date d'email non valide après tentatives de parsing:",
          dateString
        );
        return null;
      }

      const timeAgo = formatDistanceToNow(emailDate, {
        locale: fr,
        addSuffix: true,
      });

      return {
        formatted: format(emailDate, "dd/MM/yyyy HH:mm"),
        timeAgo: timeAgo,
      };
    } catch (error) {
      console.error(
        "Erreur lors du formatage de la date d'email:",
        dateString,
        error
      );
      return null;
    }
  };

  const getFilteredRapports = (list) => {
    if (!searchTerm) return list;

    const words = String(searchTerm)
        .trim()
        .split(/\s+/)
        .filter(Boolean);

    return list.filter((rapport) =>
      words.every(
        (word) =>
          rapport.name?.toLowerCase().includes(word.toLowerCase()) ||
          rapport.to?.toLowerCase().includes(word.toLowerCase()) ||
          rapport.residency?.toLowerCase().includes(word.toLowerCase()) ||
          rapport.category?.toLowerCase().includes(word.toLowerCase()) ||
          rapport.localisation?.toLowerCase().includes(word.toLowerCase()),
      ),
    );
  };

  // Séparer les rapports à relancer des rapports en attente normale
  const separateRapports = (rapports) => {
    const needsRelance = [];
    const normal = [];

    rapports.forEach((rapport) => {
      if (shouldRelance(rapport)) {
        needsRelance.push(rapport);
      } else {
        normal.push(rapport);
      }
    });

    return { needsRelance, normal };
  };

  const filteredAttente = getFilteredRapports(rapports.enAttente);
  const { needsRelance, normal } = separateRapports(filteredAttente);

  // Trier par date (plus récent d'abord)
  const sortByDate = (list) => {
    return [...list].sort((a, b) => {
      const [dA, mA, yA] = a.date.split("/").map(Number);
      const [dB, mB, yB] = b.date.split("/").map(Number);
      return new Date(yB, mB - 1, dB) - new Date(yA, mA - 1, dA);
    });
  };

  const sortedNeedsRelance = sortByDate(needsRelance);
  const sortedNormal = sortByDate(normal);
  const sortedAEnvoyer = sortByDate(getFilteredRapports(rapports.aEnvoyer));

  // Modification du rendu du bouton "Annuler la relance" pour les rapports nécessitant une relance
  const renderRelanceSection = (rapport) => {
    return (
      <div className="flex gap-2">
        <RapportsPdfRenderer id={rapport._id} />
        <Button
          size="sm"
          className="bg-red-600 text-white hover:bg-red-700"
          onClick={() => openConfirmDialog("relance", rapport._id)}
        >
          <Mail className="h-4 w-4 mr-1" /> Envoyer la relance
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="text-gray-700"
          onClick={() => openRelanceDialog(rapport._id)}
        >
          <Calendar className="h-4 w-4 mr-1" /> Gérer la relance
        </Button>
      </div>
    );
  };

  // Modification du rendu du bouton "Annuler la relance" pour les rapports normaux
  const renderNormalRelanceButton = (rapport) => {
    return rapport.date_relance_email ? (
      <Button
        size="sm"
        variant="outline"
        className="text-gray-700"
        onClick={() => openRelanceDialog(rapport._id)}
      >
        <Calendar className="h-4 w-4 mr-1" /> Gérer la relance
      </Button>
    ) : null;
  };

  if (!loaded) {
    return (
      <div className="flex justify-center items-center min-h-[80vh]">
        <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-6 px-4">
      <div className="mb-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h1 className="text-2xl font-bold flex items-center">
          <TriangleAlert className="mr-2 h-6 w-6 text-amber-500" />
          Rapports à modifier
        </h1>
        <div className="w-full sm:w-64">
          <Input
            placeholder="Rechercher un rapport..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      {/* Rapports nécessitant une relance (prioritaire) */}
      {sortedNeedsRelance.length > 0 && (
        <div className="mb-10">
          <div className="flex items-center mb-4 bg-red-50 p-3 rounded-lg border border-red-200">
            <TriangleAlert className="mr-2 h-5 w-5 text-red-600" />
            <h2 className="text-xl font-semibold text-red-800">
              En attente de renvoi de relance ({sortedNeedsRelance.length})
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {sortedNeedsRelance.map((rapport) => {
              const relanceInfo = formatRelanceInfo(rapport);
              const emailInfo = formatEmailDate(rapport.date_email);

              return (
                <div
                  key={rapport._id}
                  className="bg-white border border-red-300 rounded-lg shadow-sm overflow-hidden"
                >
                  <div className="bg-red-50 border-b border-red-200 px-4 py-2">
                    <Badge className="bg-red-100 text-red-800 border-red-300 hover:bg-red-200">
                      <TriangleAlert className="h-3 w-3 mr-1" />
                      Relance nécessaire
                    </Badge>
                  </div>

                  <div className="p-4">
                    <h3 className="font-semibold text-lg mb-2 line-clamp-2">
                      {rapport.name}
                    </h3>

                    <div className="space-y-2 mb-4 text-sm">
                      <div>
                        <span className="font-medium">Adhérent:</span>{" "}
                        {rapport.to}
                      </div>
                      <div>
                        <span className="font-medium">Catégorie:</span>{" "}
                        {rapport.category}
                      </div>
                      <div>
                        <span className="font-medium">Résidence:</span>{" "}
                        {rapport.residency}
                      </div>
                      <div>
                        <span className="font-medium">Localisation:</span>{" "}
                        {rapport.localisation}
                      </div>

                      {emailInfo && (
                        <div className="bg-blue-50 p-2 rounded-md border border-blue-100">
                          <div className="text-blue-700 font-medium flex items-center">
                            <Mail className="h-4 w-4 mr-1" />
                            Statut de l'email:
                          </div>
                          <div className="ml-5 text-blue-600">
                            <div>
                              Envoyé le{" "}
                              <span className="font-medium">
                                {emailInfo.formatted}
                              </span>{" "}
                              ({emailInfo.timeAgo})
                            </div>
                          </div>
                        </div>
                      )}

                      {relanceInfo && (
                        <div className="bg-red-50 p-2 rounded-md border border-red-100">
                          <div className="text-red-700 font-medium flex items-center">
                            <Clock className="h-4 w-4 mr-1" />
                            Statut de la relance:
                          </div>
                          <div className="ml-5 text-red-600">
                            {relanceInfo.text}
                          </div>
                        </div>
                      )}
                    </div>

                    {rapport.errors && rapport.errors.length > 0 && (
                      <div className="mb-4 bg-amber-50 p-2 rounded-md border border-amber-100">
                        <h4 className="font-medium mb-1 flex items-center text-amber-700">
                          <AlertCircle className="h-4 w-4 mr-1" /> Remarques à
                          corriger:
                        </h4>
                        <ul className="list-disc pl-5 text-sm text-amber-700">
                          {rapport.errors.map((error, idx) => (
                            <li key={idx}>{error}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  <div className="bg-gray-50 border-t border-gray-200 px-4 py-3 flex justify-between">
                    {renderRelanceSection(rapport)}
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => openDeleteDialog(rapport._id)}
                      className="text-red-500 hover:text-red-700"
                      title="Supprimer le rapport"
                    >
                      <Trash2 className="h-5 w-5" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Rapports en attente de correction (status 8 normaux) */}
      <div className="mb-10">
        <div className="flex items-center mb-4 bg-blue-50 p-3 rounded-lg border border-blue-200">
          <Clock className="mr-2 h-5 w-5 text-blue-600" />
          <h2 className="text-xl font-semibold text-blue-800">
            En attente de correction ({sortedNormal.length})
          </h2>
        </div>

        {sortedNormal.length === 0 ? (
          <div className="text-center py-8 bg-gray-50 rounded-lg border border-gray-200">
            <p className="text-gray-500">
              Aucun rapport en attente de correction
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {sortedNormal.map((rapport) => {
              const relanceInfo = formatRelanceInfo(rapport);
              const emailInfo = formatEmailDate(rapport.date_email);

              return (
                <div
                  key={rapport._id}
                  className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden"
                >
                  <div className="bg-blue-50 border-b border-blue-200 px-4 py-2">
                    <Badge className="bg-blue-100 text-blue-800 border-blue-300 hover:bg-blue-200">
                      <CheckCircle2 className="h-3 w-3 mr-1" />
                      Email envoyé
                    </Badge>
                  </div>

                  <div className="p-4">
                    <h3 className="font-semibold text-lg mb-2 line-clamp-2">
                      {rapport.name}
                    </h3>

                    <div className="space-y-2 mb-4 text-sm">
                      <div>
                        <span className="font-medium">Adhérent:</span>{" "}
                        {rapport.to}
                      </div>
                      <div>
                        <span className="font-medium">Catégorie:</span>{" "}
                        {rapport.category}
                      </div>
                      <div>
                        <span className="font-medium">Résidence:</span>{" "}
                        {rapport.residency}
                      </div>
                      <div>
                        <span className="font-medium">Localisation:</span>{" "}
                        {rapport.localisation}
                      </div>

                      {emailInfo && (
                        <div className="bg-blue-50 p-2 rounded-md border border-blue-100">
                          <div className="text-blue-700 font-medium flex items-center">
                            <Mail className="h-4 w-4 mr-1" />
                            Statut de l'email:
                          </div>
                          <div className="ml-5 text-blue-600">
                            <div>
                              Envoyé le{" "}
                              <span className="font-medium">
                                {emailInfo.formatted}
                              </span>{" "}
                              ({emailInfo.timeAgo})
                            </div>
                          </div>
                        </div>
                      )}

                      {relanceInfo && (
                        <div className="bg-amber-50 p-2 rounded-md border border-amber-100">
                          <div className="text-amber-700 font-medium flex items-center">
                            <Clock className="h-4 w-4 mr-1" />
                            Statut de la relance:
                          </div>
                          <div className="ml-5 text-amber-600">
                            {relanceInfo.text}
                          </div>
                        </div>
                      )}
                    </div>

                    {rapport.errors && rapport.errors.length > 0 && (
                      <div className="mb-4 bg-amber-50 p-2 rounded-md border border-amber-100">
                        <h4 className="font-medium mb-1 flex items-center text-amber-700">
                          <AlertCircle className="h-4 w-4 mr-1" /> Remarques à
                          corriger:
                        </h4>
                        <ul className="list-disc pl-5 text-sm text-amber-700">
                          {rapport.errors.map((error, idx) => (
                            <li key={idx}>{error}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  <div className="bg-gray-50 border-t border-gray-200 px-4 py-3 flex justify-between">
                    <div className="flex gap-2">
                      <RapportsPdfRenderer id={rapport._id} />
                      {renderNormalRelanceButton(rapport)}
                    </div>

                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => openDeleteDialog(rapport._id)}
                      className="text-red-500 hover:text-red-700"
                      title="Supprimer le rapport"
                    >
                      <Trash2 className="h-5 w-5" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Rapports à envoyer (status 7) - placés en dernier */}
      <div className="mb-10">
        <div className="flex items-center mb-4 bg-amber-50 p-3 rounded-lg border border-amber-200">
          <MailX className="mr-2 h-5 w-5 text-amber-600" />
          <h2 className="text-xl font-semibold text-amber-800">
            À envoyer au consultant ({sortedAEnvoyer.length})
          </h2>
        </div>

        {sortedAEnvoyer.length === 0 ? (
          <div className="text-center py-8 bg-gray-50 rounded-lg border border-gray-200">
            <p className="text-gray-500">Aucun rapport à envoyer</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {sortedAEnvoyer.map((rapport) => (
              <div
                key={rapport._id}
                className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden"
              >
                <div className="bg-amber-50 border-b border-amber-200 px-4 py-2">
                  <Badge className="bg-amber-100 text-amber-800 border-amber-300 hover:bg-amber-200">
                    <TriangleAlert className="h-3 w-3 mr-1" />À envoyer
                  </Badge>
                </div>

                <div className="p-4">
                  <h3 className="font-semibold text-lg mb-2 line-clamp-2">
                    {rapport.name}
                  </h3>

                  <div className="space-y-2 mb-4 text-sm">
                    <div>
                      <span className="font-medium">Adhérent:</span>{" "}
                      {rapport.to}
                    </div>
                    <div>
                      <span className="font-medium">Catégorie:</span>{" "}
                      {rapport.category}
                    </div>
                    <div>
                      <span className="font-medium">Résidence:</span>{" "}
                      {rapport.residency}
                    </div>
                    <div>
                      <span className="font-medium">Localisation:</span>{" "}
                      {rapport.localisation}
                    </div>

                    <div className="flex items-center text-amber-700 font-medium">
                      <MailX className="h-4 w-4 mr-1" />
                      Email non envoyé au consultant
                    </div>
                  </div>

                  {rapport.errors && rapport.errors.length > 0 && (
                    <div className="mb-4">
                      <h4 className="font-medium mb-1 flex items-center text-amber-700">
                        <AlertCircle className="h-4 w-4 mr-1" /> Remarques:
                      </h4>
                      <ul className="list-disc pl-5 text-sm text-amber-700">
                        {rapport.errors.map((error, idx) => (
                          <li key={idx}>{error}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <div className="bg-gray-50 border-t border-gray-200 px-4 py-3 flex justify-between">
                  <RapportsPdfRenderer id={rapport._id} />
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => openDeleteDialog(rapport._id)}
                    className="text-red-500 hover:text-red-700"
                    title="Supprimer le rapport"
                  >
                    <Trash2 className="h-5 w-5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Dialog de confirmation de suppression */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Êtes-vous sûr ?</AlertDialogTitle>
            <AlertDialogDescription>
              Cette action est irréversible et supprimera définitivement le
              rapport.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setRapportToDeleteId(null)}>
              Annuler
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Dialog de confirmation pour les actions de relance */}
      <AlertDialog open={confirmDialogOpen} onOpenChange={setConfirmDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Envoyer la relance</AlertDialogTitle>
            <AlertDialogDescription>
              Un email de relance sera envoyé au consultant. Voulez-vous
              continuer?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              onClick={() => setConfirmAction({ type: "", rapportId: null })}
            >
              Annuler
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmAction}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              Confirmer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Nouveau dialogue pour la gestion des dates de relance */}
      <Dialog open={relanceDialogOpen} onOpenChange={setRelanceDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Gérer la date de relance</DialogTitle>
          </DialogHeader>

          <div className="py-4">
            <RadioGroup
              value={relanceAction.choix}
              onValueChange={(value) =>
                setRelanceAction((prev) => ({ ...prev, choix: value }))
              }
              className="space-y-4"
            >
              <div className="flex items-start space-x-3">
                <RadioGroupItem value="nouvelle" id="nouvelle" />
                <div className="flex flex-col space-y-2">
                  <Label
                    htmlFor="nouvelle"
                    className="font-medium"
                  >{`Définir une nouvelle date de relance`}</Label>

                  <div className="flex flex-col space-y-2 ml-1">
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className={`w-full justify-start text-left font-normal ${relanceAction.choix !== "nouvelle"
                              ? "opacity-50"
                              : ""
                            }`}
                          disabled={relanceAction.choix !== "nouvelle"}
                        >
                          <Calendar className="mr-2 h-4 w-4" />
                          {relanceAction.date
                            ? format(relanceAction.date, "dd MMMM yyyy", {
                              locale: fr,
                            })
                            : "Sélectionner une date"}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0">
                        <CalendarComponent
                          mode="single"
                          selected={relanceAction.date}
                          onSelect={(date) =>
                            setRelanceAction((prev) => ({ ...prev, date }))
                          }
                          initialFocus
                          disabled={(date) => date < new Date()}
                        />
                      </PopoverContent>
                    </Popover>
                    <div className="text-sm text-gray-500">
                      {relanceAction.date &&
                        `La relance sera programmée pour le ${format(
                          relanceAction.date,
                          "dd MMMM yyyy",
                          { locale: fr }
                        )}`}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-start space-x-3">
                <RadioGroupItem value="annuler" id="annuler" />
                <div>
                  <Label
                    htmlFor="annuler"
                    className="font-medium"
                  >{`Supprimer la date de relance`}</Label>
                  <p className="text-sm text-gray-500 mt-1">
                    Cette action annule complètement la relance programmée.
                  </p>
                </div>
              </div>
            </RadioGroup>
          </div>

          <DialogFooter className="sm:justify-end">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setRelanceDialogOpen(false)}
            >
              Annuler
            </Button>
            <Button
              type="button"
              onClick={handleRelanceSubmit}
              className={
                relanceAction.choix === "annuler"
                  ? "bg-amber-600 hover:bg-amber-700"
                  : "bg-blue-600 hover:bg-blue-700"
              }
            >
              {relanceAction.choix === "annuler"
                ? "Supprimer la relance"
                : "Enregistrer la date"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
