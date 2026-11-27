import React, { useState, useEffect } from "react";
import axios from "axios";
import { getApiErrorMessage, readApiErrorMessage } from "@/utils/api-error";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Calendar,
  Building,
  MapPin,
  FileText,
  ChevronRight,
  ClipboardList,
  Info,
  Mail,
  TriangleAlert,
  XCircle,
  FilePlus,
  FileMinus,
  Eye,
  EyeOff,
  Link2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/components/toast";
import { associateReserve, fetchReservePreview } from "@/pages/reserves/shared/reserves-api";
import { formatRelativeDate } from "../utils/dateUtils";
import { renderExtensionBadges } from "../utils/extensionUtils";
import { RapportsPdfRenderer } from "@/components/datatable/renderers/rapports-pdf-renderer";

/** Extensions considérées comme porteuses de réserves. */
const RESERVE_EXCEL_EXTENSIONS = ["xlsx", "xls", "xlsm", "xlsb"];

export const RapportEditDialog = ({
  open,
  onOpenChange,
  rapport,
  onRapportUpdated,
  remainingCount = 0,
  onNextRapport,
}) => {
  const [status, setStatus] = useState(rapport.status?.toString() || "0");
  const [errors, setErrors] = useState(rapport.errors || []);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [processingNext, setProcessingNext] = useState(false);
  const [pdfUrl, setPdfUrl] = useState(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfVisible, setPdfVisible] = useState(false);

  // --- Réserves pré-remplies au scan AA SITE ---
  const [reservePreview, setReservePreview] = useState(null);
  const [reservePreviewLoading, setReservePreviewLoading] = useState(false);
  const [directoryLoaded, setDirectoryLoaded] = useState(false);
  const [prestataires, setPrestataires] = useState([]);
  const [adherents, setAdherents] = useState([]);
  const [prestataireId, setPrestataireId] = useState("");
  const [adherentId, setAdherentId] = useState("");
  const [aliasPrestataire, setAliasPrestataire] = useState(true);
  const [aliasAdherent, setAliasAdherent] = useState(true);
  const [associating, setAssociating] = useState(false);
  const [syncedLocally, setSyncedLocally] = useState(false);

  // La modale s'auto-répare : si l'indicateur n'a jamais été persisté, l'aperçu
  // du classeur suffit à afficher les réserves et les selects d'association.
  const hasExcel = (rapport.extensions || []).some((extension) =>
    RESERVE_EXCEL_EXTENSIONS.includes(String(extension || "").toLowerCase())
  );
  const reserveFromRow = rapport.reserve_detected === true;
  const reserveFromPreview =
    reservePreview?.excelFound === true && (reservePreview?.detected?.lignes || 0) > 0;
  const reserveDetected = reserveFromRow || reserveFromPreview;
  const reserveSynced = syncedLocally || rapport.reserve_sync_status === "synced";
  // Une réserve détectée mais non rattachée bloque la validation (statuts 1 et 3).
  const reserveBlocked = reserveDetected && !reserveSynced && (!prestataireId || !adherentId);

  // reset on rapport change
  useEffect(() => {
    setStatus(rapport.status?.toString() || "0");
    setErrors(rapport.errors || []);
    setProcessingNext(false);
    setReservePreview(null);
    setPrestataireId("");
    setAdherentId("");
    setSyncedLocally(false);
    setAliasPrestataire(true);
    setAliasAdherent(true);
  }, [rapport]);

  // Annuaire des comptes à associer (prestataires et adhérents).
  useEffect(() => {
    if (!open || !reserveDetected || directoryLoaded) {
      return;
    }

    let cancelled = false;
    axios
      .get("/api/users")
      .then((response) => {
        if (cancelled) {
          return;
        }
        const users = Array.isArray(response.data) ? response.data : [];
        setPrestataires(
          users.filter((user) => ["Prestataire", "Sous-Prestataire"].includes(user.role)),
        );
        setAdherents(users.filter((user) => user.role === "Adhérent"));
        setDirectoryLoaded(true);
      })
      .catch((error) => console.error("Erreur de chargement des comptes :", error));

    return () => {
      cancelled = true;
    };
  }, [open, reserveDetected, directoryLoaded]);

  // Aperçu du classeur et résolution automatique (valeur trouvée).
  // Déclenché dès qu'un classeur existe, même si l'indicateur persisté est
  // absent : la modale reste utilisable sur les rapports enregistrés avant la
  // fonctionnalité.
  useEffect(() => {
    if (!open || !(reserveFromRow || hasExcel)) {
      return;
    }

    let cancelled = false;
    setReservePreviewLoading(true);

    fetchReservePreview(rapport._id)
      .then((data) => {
        if (cancelled) {
          return;
        }
        setReservePreview(data);
        setPrestataireId(data?.resolution?.prestataire?._id || "");
        setAdherentId(data?.resolution?.adherent?._id || "");
      })
      .catch((error) => console.error("Erreur de prévisualisation des réserves :", error))
      .finally(() => {
        if (!cancelled) {
          setReservePreviewLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open, rapport._id, reserveFromRow, hasExcel]);

  const handleAssociate = async () => {
    if (!prestataireId || !adherentId) {
      toast.error("Association incomplète", {
        description: "Sélectionnez le prestataire et l'adhérent de la réserve.",
      });
      return;
    }

    setAssociating(true);
    try {
      const aliases = {};
      const detectedPrestataire = reservePreview?.detected?.prestataireName;
      const detectedAdherent = reservePreview?.detected?.adherentName;

      if (aliasPrestataire && detectedPrestataire) {
        aliases.prestataire = [detectedPrestataire];
      }
      if (aliasAdherent && detectedAdherent) {
        aliases.adherent = [detectedAdherent];
      }

      const result = await associateReserve({
        rapportId: rapport._id,
        prestataireId,
        adherentId,
        aliases,
      });

      setSyncedLocally(true);
      const addedAliases = [
        ...(result?.aliasesAdded?.prestataire || []),
        ...(result?.aliasesAdded?.adherent || []),
      ];

      toast.success("Réserve associée et synchronisée", {
        description:
          addedAliases.length > 0
            ? `Alias ajouté(s) : ${addedAliases.join(", ")}`
            : "Le rapport peut maintenant être validé.",
      });

      await onRapportUpdated?.();
    } catch (error) {
      toast.error("Association impossible", {
        description:
          getApiErrorMessage(error) || error.message || "Réessayez dans un instant.",
      });
    } finally {
      setAssociating(false);
    }
  };

  // load PDF on open
  useEffect(() => {
    if (!open) return;
    setPdfLoading(true);
    axios
      .get(`/api/rapports/${rapport._id}/file`, {
        responseType: "blob",
      })
      .then((res) => setPdfUrl(URL.createObjectURL(res.data)))
      .catch((err) => {
        console.error("Erreur chargement PDF :", err);
        setPdfUrl(null);
      })
      .finally(() => setPdfLoading(false));
  }, [open, rapport._id]);

  // ensure at least one error field
  useEffect(() => {
    if (status === "7" && errors.length === 0) {
      setErrors([""]);
    }
  }, [status, errors]);

  const updateError = (i, v) => {
    const next = [...errors];
    next[i] = v;
    setErrors(next);
  };
  const addErrorField = () => setErrors((e) => [...e, ""]);
  const removeErrorField = (i) => {
    if (errors.length > 1) setErrors((e) => e.filter((_, idx) => idx !== i));
  };

  const handleSubmit = async (next) => {
    setIsSubmitting(true);
    if (next) setProcessingNext(true);

    if (status === "7") {
      const valid = errors.filter((e) => e.trim() !== "");
      if (valid.length === 0) {
        toast.error("Veuillez décrire au moins une erreur pour ce statut.");
        setIsSubmitting(false);
        setProcessingNext(false);
        return;
      }
      setErrors(valid);
    }

    try {
      const payload = {
        status: parseInt(status, 10),
        errors: errors.filter((e) => e.trim() !== ""),
        ...(prestataireId ? { prestataireId } : {}),
        ...(adherentId ? { adherentId } : {}),
      };
      const resp = await axios.post(`/api/rapports/${rapport._id}/status`, payload);
      if (!resp.data.success) {
        throw new Error(readApiErrorMessage(resp.data) || "Échec de la mise à jour");
      }

      // Attendre que les données soient rafraîchies avant de passer au suivant
      await onRapportUpdated();

      if (next && onNextRapport) {
        onNextRapport(rapport._id);
      } else {
        onOpenChange(false);
      }

      toast.success("Succès :", {
        description: "Le rapport a été mis à jour avec succès.",
      });
    } catch (err) {
      toast.error("Erreur :", {
        description:
          getApiErrorMessage(err) ||
          err.message ||
          "Problème de communication.",
      });
      setProcessingNext(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={pdfVisible ? "md:max-w-[95vw] w-[95vw]" : "md:max-w-3xl"}>
        <div
          className={
            pdfVisible
              ? "flex max-h-[90vh] overflow-hidden"
              : "flex max-h-[80vh] overflow-hidden"
          }
        >
          {/* -- PDF panel, collapsible -- */}
          <div
            className={`transition-all duration-300 ${
              pdfVisible ? "w-[60%]" : "w-12"
            } bg-gray-50 border-r flex flex-col`}
          >
            {/* toggle handle */}
            <div className="m-auto min-h-[50px] flex items-center justify-center">
              <button
                onClick={() => setPdfVisible((v) => !v)}
                className="p-2 hover:bg-gray-200 rounded"
                aria-label={pdfVisible ? "Masquer le PDF" : "Afficher le PDF"}
              >
                {pdfVisible ? (
                  <EyeOff className="h-6 w-6 text-gray-600" />
                ) : (
                  <Eye className="h-6 w-6 text-gray-600" />
                )}
              </button>
            </div>
            {/* PDF content */}
            {pdfVisible && (
              <div className="flex-1 overflow-auto">
                {pdfLoading ? (
                  <div className="w-full h-full flex items-center justify-center">
                    <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
                  </div>
                ) : pdfUrl ? (
                  <iframe
                    src={`${pdfUrl}#zoom=75&toolbar=0&navpanes=0`}
                    className="w-full h-full border-none"
                    style={{
                      minHeight: "90vh",
                      width: "100%",
                      display: "block",
                    }}
                  />
                ) : (
                  <p className="text-gray-500 p-4">Aperçu PDF non disponible</p>
                )}
              </div>
            )}
          </div>

          {/* -- Form panel -- */}
          <div className="flex-grow flex flex-col">
            <DialogHeader className="px-6 py-4 border-b flex items-center justify-between">
              <div className="flex items-center">
                <FileText className="h-5 w-5 text-blue-600 mr-2" />
                <DialogTitle className="text-xl font-bold">
                  Édition du rapport
                </DialogTitle>
              </div>
              {!pdfVisible && (
                <div className="flex items-center gap-2">
                  {/* open separate modal */}
                  <RapportsPdfRenderer id={rapport._id} />
                </div>
              )}
            </DialogHeader>

            <ScrollArea key={rapport._id} className="flex-grow overflow-auto">
              <div className="p-6 space-y-6">
                {/* -- Nom du document -- */}
                <div>
                  <Label className="text-sm mb-1 block">Nom du document</Label>
                  <div className="relative">
                    <Input
                      value={rapport.name}
                      readOnly
                      className="pl-9 bg-white focus:ring-0 cursor-default"
                    />
                    <FileText className="absolute left-2.5 top-2.5 h-4 w-4 text-blue-500" />
                  </div>
                </div>

                {/* -- Infos basiques -- */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[
                    {
                      label: "Date",
                      value: rapport.date,
                      icon: <Calendar className="h-4 w-4 text-gray-500" />,
                    },
                    {
                      label: "Catégorie",
                      value: rapport.category,
                      icon: <FileText className="h-4 w-4 text-gray-500" />,
                    },
                    {
                      label: "Localisation",
                      value: rapport.localisation,
                      icon: <MapPin className="h-4 w-4 text-gray-500" />,
                    },
                    {
                      label: "Résidence",
                      value: rapport.residency,
                      icon: <Building className="h-4 w-4 text-gray-500" />,
                    },
                  ].map((f, i) => (
                    <div key={i} className="space-y-1">
                      <Label className="text-sm text-gray-500 block">
                        {f.label}
                      </Label>
                      <div className="relative">
                        <Input
                          value={f.value}
                          readOnly
                          className="pl-9 bg-white focus:ring-0 cursor-default"
                        />
                        <div className="absolute left-2.5 top-2.5">
                          {f.icon}
                        </div>
                        {f.label === "Date" && (
                          <span className="absolute right-2.5 top-2.5 text-xs text-gray-500">
                            {formatRelativeDate(rapport.date)}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* -- Extensions -- */}
                <div>
                  <Label className="text-sm text-gray-500 block">
                    Extensions
                  </Label>
                  <div className="p-3 border rounded-md border-gray-200">
                    <div className="flex flex-wrap gap-2">
                      {renderExtensionBadges(rapport.extensions || [])}
                    </div>
                  </div>
                </div>

                {/* -- Anciennes erreurs -- */}
                {rapport.errors && rapport.errors.length > 0 && (
                  <div>
                    <Label className="text-sm text-gray-500 block flex items-center">
                      <TriangleAlert className="h-4 w-4 text-amber-500 mr-2 mb-2" />
                      Anciennes erreurs à corriger
                    </Label>
                    <div className="p-3 border border-amber-200 rounded-md bg-amber-50 mt-2">
                      <ul className="list-disc pl-5 space-y-1 text-sm text-gray-700">
                        {rapport.errors.map((error, index) => (
                          <li key={index}>{error}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}

                {/* -- Réserve détectée : association obligatoire avant validation -- */}
                {reserveDetected && (
                  <div className="rounded-md border border-blue-200 bg-blue-50 p-4 space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <ClipboardList className="h-5 w-5 text-blue-600" />
                      <h3 className="text-base font-medium">Réserve détectée</h3>
                      <Badge
                        className={
                          reserveSynced
                            ? "bg-green-600 text-white"
                            : "bg-amber-100 text-amber-800 border-amber-300"
                        }
                        variant={reserveSynced ? "default" : "outline"}
                      >
                        {reserveSynced ? "Synchronisée" : "Association requise"}
                      </Badge>
                      <span className="text-sm text-muted-foreground">
                        {reservePreview?.detected?.lignes ?? rapport.reserve_lines ?? 0} ligne(s)
                        {reservePreview
                          ? ` · ${reservePreview.detected.contrat} contrat / ${reservePreview.detected.proprietaire} propriétaire`
                          : ""}
                      </span>
                    </div>

                    {rapport.reserve_sync_message ? (
                      <p className="text-sm text-blue-800">{rapport.reserve_sync_message}</p>
                    ) : null}

                    {reservePreview?.ignored?.total > 0 ? (
                      <p className="text-xs text-muted-foreground">
                        {reservePreview.ignored.total} ligne(s) du classeur ignorée(s) : hors
                        résidence (colonne F) / localisation (colonne K) du rapport.
                      </p>
                    ) : null}

                    {reservePreview?.scope && reservePreview.scope.filtered === false ? (
                      <p className="text-xs text-amber-700">
                        Filtre résidence/localisation inactif : le rapport n'a pas de résidence ou de
                        localisation enregistrée.
                      </p>
                    ) : null}

                    {reservePreviewLoading ? (
                      <p className="text-sm text-muted-foreground">Lecture du classeur…</p>
                    ) : reservePreview?.excelFound === false ? (
                      <p className="text-sm text-amber-700">
                        {reservePreview?.error ||
                          "Classeur introuvable : impossible de pré-remplir les réserves."}
                      </p>
                    ) : (
                      <div className="space-y-1">
                        <p className="text-xs font-medium text-blue-900 uppercase">
                          Réserves à rattacher
                        </p>
                        <ul className="list-disc pl-5 text-sm text-blue-900 max-h-40 overflow-y-auto">
                          {(reservePreview?.lines || []).map((line, index) => (
                            <li key={index}>
                              <span className="font-medium">
                                {line.type === "contrat" ? "[contrat]" : "[propriétaire]"}
                              </span>{" "}
                              {line.description}
                            </li>
                          ))}
                        </ul>
                        {reservePreview?.truncated ? (
                          <p className="text-xs text-muted-foreground">
                            Affichage limité aux {reservePreview.lines.length} premières lignes du
                            classeur.
                          </p>
                        ) : null}
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label className="text-xs font-medium text-blue-900">Prestataire</Label>
                        <Select value={prestataireId} onValueChange={setPrestataireId}>
                          <SelectTrigger className="bg-white">
                            <SelectValue placeholder="Sélectionner un prestataire" />
                          </SelectTrigger>
                          <SelectContent>
                            {prestataires.map((user) => (
                              <SelectItem key={user._id} value={user._id}>
                                {user.username}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <p className="text-xs text-muted-foreground">
                          Valeur trouvée : «{" "}
                          {reservePreview?.detected?.prestataireName ||
                            rapport.reserve_prestataire_name ||
                            "—"}{" "}
                          »{" "}
                          {reservePreview?.resolution?.prestataire
                            ? `— associée à ${reservePreview.resolution.prestataire.username}`
                            : "— aucun compte correspondant"}
                        </p>
                        {prestataireId &&
                        reservePreview?.detected?.prestataireName &&
                        reservePreview.detected.prestataireName !==
                          prestataires.find((user) => user._id === prestataireId)?.username ? (
                          <label className="flex items-center gap-2 text-xs cursor-pointer">
                            <Checkbox
                              checked={aliasPrestataire}
                              onCheckedChange={(value) => setAliasPrestataire(Boolean(value))}
                            />
                            Ajouter « {reservePreview.detected.prestataireName} » comme alias
                          </label>
                        ) : null}
                      </div>

                      <div className="space-y-1">
                        <Label className="text-xs font-medium text-blue-900">Adhérent</Label>
                        <Select value={adherentId} onValueChange={setAdherentId}>
                          <SelectTrigger className="bg-white">
                            <SelectValue placeholder="Sélectionner un adhérent" />
                          </SelectTrigger>
                          <SelectContent>
                            {adherents.map((user) => (
                              <SelectItem key={user._id} value={user._id}>
                                {user.username}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <p className="text-xs text-muted-foreground">
                          Valeur trouvée : «{" "}
                          {reservePreview?.detected?.adherentName ||
                            rapport.reserve_adherent_name ||
                            "—"}{" "}
                          »{" "}
                          {reservePreview?.resolution?.adherent
                            ? `— associée à ${reservePreview.resolution.adherent.username}`
                            : "— aucun compte correspondant"}
                        </p>
                        {adherentId &&
                        reservePreview?.detected?.adherentName &&
                        reservePreview.detected.adherentName !==
                          adherents.find((user) => user._id === adherentId)?.username ? (
                          <label className="flex items-center gap-2 text-xs cursor-pointer">
                            <Checkbox
                              checked={aliasAdherent}
                              onCheckedChange={(value) => setAliasAdherent(Boolean(value))}
                            />
                            Ajouter « {reservePreview.detected.adherentName} » comme alias
                          </label>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-muted-foreground">
                        Tant que les deux comptes ne sont pas associés, la validation (statuts
                        « Valide avec mail » et « Valide sans mail ») est bloquée.
                      </p>
                      <Button
                        onClick={handleAssociate}
                        disabled={associating || reserveSynced || !prestataireId || !adherentId}
                        className="bg-blue-600 hover:bg-blue-700 text-white gap-2"
                      >
                        <Link2 className="h-4 w-4" />
                        {reserveSynced
                          ? "Réserve synchronisée"
                          : associating
                            ? "Association…"
                            : "Associer et synchroniser"}
                      </Button>
                    </div>
                  </div>
                )}

                {/* -- Statut & erreurs -- */}
                <div className="pt-4 border-t">
                  <div className="flex items-center mb-3">
                    <Info className="h-5 w-5 text-blue-500 mr-2" />
                    <h3 className="text-lg font-medium">Modifier le statut</h3>
                  </div>
                  <RadioGroup
                    value={status}
                    onValueChange={setStatus}
                    className="space-y-3"
                  >
                    {[
                      {
                        id: "0",
                        icon: <Info className="h-5 w-5 text-gray-500 mr-2" />,
                        title: "En attente",
                        desc: "Pas encore traité",
                        color: "gray",
                      },
                      {
                        id: "3",
                        icon: <Mail className="h-5 w-5 text-blue-600 mr-2" />,
                        title: (
                          <>
                            Valide{" "}
                            <span className="text-red-600 font-semibold">
                              SANS
                            </span>{" "}
                            mail
                          </>
                        ),
                        desc: "Validé sans notification",
                        color: "green",
                      },
                      {
                        id: "1",
                        icon: <Mail className="h-5 w-5 text-blue-600 mr-2" />,
                        title: (
                          <>
                            Valide{" "}
                            <span className="text-green-600 font-semibold">
                              AVEC
                            </span>{" "}
                            mail
                          </>
                        ),
                        desc: "Un mail sera envoyé",
                        color: "blue",
                      },
                      {
                        id: "7",
                        icon: (
                          <TriangleAlert className="h-5 w-5 text-amber-600 mr-2" />
                        ),
                        title: "Modifications consultant",
                        desc: "Des corrections requises",
                        color: "amber",
                      },
                    ].map((opt) => (
                      <div
                        key={opt.id}
                        className={`flex items-center space-x-2 p-4 rounded-lg border ${
                          status === opt.id
                            ? `bg-${opt.color}-50 border-${opt.color}-300`
                            : "bg-white border-gray-200 hover:bg-gray-50"
                        }`}
                      >
                        <RadioGroupItem value={opt.id} id={`s-${opt.id}`} />
                        <Label
                          htmlFor={`s-${opt.id}`}
                          className="flex items-center cursor-pointer flex-1"
                        >
                          {opt.icon}
                          <div>
                            <div className="font-medium">{opt.title}</div>
                            <div className="text-sm text-gray-500">
                              {opt.desc}
                            </div>
                          </div>
                        </Label>
                      </div>
                    ))}
                  </RadioGroup>

                  {status === "7" && (
                    <div className="mt-4 p-4 border border-gray-200 rounded-md space-y-3">
                      <Label className="text-sm font-medium text-gray-700 flex items-center">
                        <XCircle className="h-5 w-5 text-amber-600 mr-2" />
                        Erreurs à corriger
                      </Label>
                      {errors.map((e, i) => (
                        <div key={i} className="flex items-center gap-2">
                          <Input
                            value={e}
                            onChange={(ev) => updateError(i, ev.target.value)}
                            placeholder="Décrivez l'erreur"
                            className="flex-grow"
                          />
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-red-500"
                            onClick={() => removeErrorField(i)}
                          >
                            <FileMinus className="h-5 w-5" />
                          </Button>
                        </div>
                      ))}
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-green-500 flex items-center"
                        onClick={addErrorField}
                      >
                        <FilePlus className="h-5 w-5 mr-1" /> Ajouter
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </ScrollArea>

            <DialogFooter className="py-4 px-6 border-t flex justify-between">
              <Button
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isSubmitting}
              >
                Annuler
              </Button>
              <div className="flex flex-col items-end gap-1">
                <div className="flex gap-2">
                  <Button
                    disabled={status === "0" || isSubmitting || reserveBlocked}
                    onClick={() => handleSubmit(false)}
                    className="bg-blue-600 text-white hover:bg-blue-700"
                  >
                    {isSubmitting && !processingNext
                      ? "Traitement..."
                      : "Confirmer et quitter"}
                  </Button>
                  <Button
                    disabled={status === "0" || isSubmitting || reserveBlocked}
                    onClick={() => handleSubmit(true)}
                    type="button"
                    className="bg-green-600 text-white hover:bg-green-700"
                  >
                    {processingNext
                      ? "Passage au suivant..."
                      : "Confirmer et suivant"}
                    {!processingNext && (
                      <ChevronRight className="ml-1 h-4 w-4" />
                    )}
                  </Button>
                </div>
                {reserveBlocked ? (
                  <div className="text-xs text-amber-600 font-medium">
                    Association prestataire / adhérent requise pour valider ce rapport.
                  </div>
                ) : null}
                {remainingCount > 0 && !processingNext && (
                  <div className="text-xs text-gray-500">
                    {remainingCount} rapport
                    {remainingCount > 1 ? "s" : ""} restant
                  </div>
                )}
              </div>
            </DialogFooter>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
