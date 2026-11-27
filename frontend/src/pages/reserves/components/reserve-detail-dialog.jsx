import React, { useCallback, useEffect, useMemo, useState } from "react";
import { getApiErrorMessage } from "@/utils/api-error";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertCircle, RefreshCcw } from "lucide-react";
import { RESERVE_STATUS_LABELS, VERIFIED_STATUS_HINT } from "../shared/status-labels";
import { fetchAppareilReserves } from "../shared/reserves-api";
import { ReserveLinesTable } from "./reserve-lines-table";

function formatDate(value) {
  if (!value) {
    return "—";
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("fr-FR");
}

function formatAmount(value) {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
}

function statusVariant(statut) {
  return statut === "levee" || statut === "devis_emis" ? "default" : "secondary";
}

/** Enrichit une ligne brute (contrat ou propriétaire) avec son type et son statut. */
function toLine(line, type) {
  const statut =
    type === "contrat"
      ? line.leveeLe
        ? "levee"
        : "en_attente"
      : line.devisEmisLe
        ? "devis_emis"
        : "devis_en_attente";

  return {
    ...line,
    type,
    statut,
    photos: Array.isArray(line.photo) ? line.photo.length : 0,
  };
}

/**
 * Colonnes du tableau de réserves.
 * - `type` = "contrat" ou "proprietaire" : colonnes de la vue ciblée.
 * - `type` = null + includeType : vue « appareil » (toutes les colonnes + Type).
 */
function buildLineColumns({ type = null, includeType = false }) {
  const columns = [];

  if (includeType) {
    columns.push({
      key: "type",
      header: "Type",
      sortable: true,
      width: "w-[110px]",
      render: (value) => (
        <Badge variant="outline">{value === "contrat" ? "Contrat" : "Propriétaire"}</Badge>
      ),
    });
  }

  columns.push({
    key: "description",
    header: "Réserve",
    sortable: true,
    wrap: true,
    render: (value) => <span className="break-words">{value || "—"}</span>,
  });

  if (type !== "proprietaire") {
    columns.push({ key: "priorite", header: "Priorité", sortable: true, width: "w-[100px]" });
    columns.push({
      key: "echeance",
      header: "Échéance",
      sortable: true,
      width: "w-[120px]",
      render: (value) => formatDate(value),
    });
  }

  columns.push({
    key: "statut",
    header: "Statut",
    sortable: true,
    width: "w-[150px]",
    render: (value) => (
      <Badge variant={statusVariant(value)}>{RESERVE_STATUS_LABELS[value] || value}</Badge>
    ),
  });

  if (type !== "proprietaire") {
    columns.push({
      key: "leveeLe",
      header: "Levée le",
      sortable: true,
      width: "w-[120px]",
      render: (value) => formatDate(value),
    });
  }

  if (type !== "contrat") {
    columns.push({
      key: "devisEmisLe",
      header: "Devis émis le",
      sortable: true,
      width: "w-[130px]",
      render: (value) => formatDate(value),
    });
    columns.push({ key: "numDevis", header: "N° de devis", sortable: true, width: "w-[140px]" });
    columns.push({
      key: "montantHT",
      header: "Montant HT",
      sortable: true,
      width: "w-[120px]",
      render: (value) => formatAmount(value),
    });
  }

  columns.push({ key: "photos", header: "Photos", sortable: true, width: "w-[80px]" });

  if (type !== "proprietaire") {
    columns.push({
      key: "commentairePrestataire",
      header: "Commentaire",
      sortable: true,
      wrap: true,
      render: (value) => (
        <span className="text-xs italic text-muted-foreground">{value || "—"}</span>
      ),
    });
  }

  return columns;
}

function SummaryGrid({ items = [] }) {
  return (
    <div className="grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
      {items.map(([label, value]) => (
        <div
          key={label}
          className="flex justify-between gap-3 border-b border-dashed py-1 last:border-0"
        >
          <span className="text-muted-foreground">{label}</span>
          <span className="break-words text-right font-medium">{value}</span>
        </div>
      ))}
    </div>
  );
}

/**
 * Modale de détail des réserves, partagée par les vues « Par visite » et
 * « Par appareil » :
 * - visite : résumé + bascule « Réserves contrat » / « Travaux propriétaire »,
 *   chaque onglet étant un tableau triable ;
 * - appareil : résumé + accordéon par visite (compteurs contrat/propriétaire en
 *   en-tête, tableau de réserves en contenu).
 *
 * @param {{open: boolean, onOpenChange: Function, mode: "visite"|"appareil", row: object|null, viewer: object, viewerLabel: string}} props
 */
export function ReserveDetailDialog({
  open,
  onOpenChange,
  mode = "visite",
  row,
  viewerLabel,
}) {
  const isAppareil = mode === "appareil";
  const numInstallation = row?.numInstallation ?? null;

  const [activeTab, setActiveTab] = useState("contrat");
  const [appareilState, setAppareilState] = useState({
    loading: false,
    error: null,
    visits: [],
    total: 0,
    truncated: false,
  });

  useEffect(() => {
    if (open) {
      setActiveTab("contrat");
    }
  }, [open, row]);

  const loadAppareil = useCallback(async () => {
    if (!isAppareil) {
      return;
    }

    setAppareilState({ loading: true, error: null, visits: [], total: 0, truncated: false });

    try {
      const result = await fetchAppareilReserves({ numInstallation });
      setAppareilState({
        loading: false,
        error: null,
        visits: result.visits,
        total: result.total,
        truncated: result.truncated,
      });
    } catch (error) {
      setAppareilState({ loading: false, error, visits: [], total: 0, truncated: false });
    }
  }, [isAppareil, numInstallation]);

  useEffect(() => {
    if (open && isAppareil) {
      loadAppareil();
    }
  }, [open, isAppareil, loadAppareil]);

  const contratLines = useMemo(
    () =>
      (Array.isArray(row?.reservesContrat) ? row.reservesContrat : []).map((line) =>
        toLine(line, "contrat"),
      ),
    [row],
  );

  const proprietaireLines = useMemo(
    () =>
      (Array.isArray(row?.reservesProprietaire) ? row.reservesProprietaire : []).map((line) =>
        toLine(line, "proprietaire"),
      ),
    [row],
  );

  const contratColumns = useMemo(() => buildLineColumns({ type: "contrat" }), []);
  const proprietaireColumns = useMemo(() => buildLineColumns({ type: "proprietaire" }), []);
  const appareilColumns = useMemo(
    () => buildLineColumns({ type: null, includeType: true }),
    [],
  );

  const title = isAppareil
    ? row?.numInstallation
      ? "Appareil n° " + row.numInstallation
      : "Appareil sans numéro"
    : row?.residency || "Détail de la visite";

  const description = isAppareil
    ? [
        row?.adresse,
        row?.suiteAdresse,
        [row?.cp, row?.ville].filter(Boolean).join(" "),
        row?.residence,
        row?.localisation,
      ]
        .filter(Boolean)
        .join(" · ")
    : [row?.localisation, row?.adresse, row?.suiteAdresse, row?.ville, row?.cp]
        .filter(Boolean)
        .join(" · ");

  const visitSummary = [
    ["Prestataire", row?.prestataireUsername || "—"],
    ["Adhérent", row?.adherentUsername || "—"],
    ["Date de visite", formatDate(row?.dateVisite)],
    ["Exercice", row?.exercice || "—"],
    ["Type de diagnostic", row?.typeDeDiag || "—"],
    ["N° installation", row?.numInstallation || "—"],
    ["Rapport", row?.rapportName || "—"],
    ["Périmètre", viewerLabel || "—"],
  ];

  const appareilSummary = [
    ["Adhérent", row?.adherentUsername || "—"],
    ["Prestataire", row?.prestataireUsername || "—"],
    ["Résidence", row?.residence || "—"],
    ["Localisation", row?.localisation || "—"],
    [
      "Adresse",
      [row?.adresse, row?.suiteAdresse, row?.ville, row?.cp].filter(Boolean).join(" ") || "—",
    ],
    ["Visites", row?.visites ?? appareilState.total ?? 0],
    ["Réserves contrat", (row?.nbContratLevees || 0) + " / " + (row?.nbContrat || 0) + " levées"],
    [
      "Devis propriétaire",
      (row?.nbDevisEmis || 0) + " / " + (row?.nbProprietaire || 0) + " émis",
    ],
    ["Périmètre", viewerLabel || "—"],
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[90vh] max-h-[90vh] w-[95vw] max-w-[1100px] flex-col gap-0 overflow-hidden p-0 sm:max-w-[1100px]">
        <DialogHeader className="shrink-0 border-b px-6 pb-4 pr-14 pt-6 text-left">
          <DialogTitle className="text-xl font-semibold">{title}</DialogTitle>
          <DialogDescription className="break-words">
            {description || "Aucune adresse renseignée."}
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          <SummaryGrid items={isAppareil ? appareilSummary : visitSummary} />

          <Separator className="my-4" />

          {isAppareil ? (
            appareilState.loading ? (
              <div className="space-y-3">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : appareilState.error ? (
              <div className="flex flex-col items-center gap-3 py-10 text-center">
                <AlertCircle className="h-6 w-6 text-destructive" />
                <p className="max-w-md text-sm text-muted-foreground">
                  {getApiErrorMessage(appareilState.error) ||
                    "Impossible de charger les réserves de cet appareil."}
                </p>
                <Button variant="outline" size="sm" className="gap-2" onClick={loadAppareil}>
                  <RefreshCcw className="h-4 w-4" />
                  Réessayer
                </Button>
              </div>
            ) : appareilState.visits.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Aucune réserve enregistrée pour cet appareil.
              </p>
            ) : (
              <div className="space-y-3">
                {appareilState.truncated ? (
                  <p className="text-xs text-amber-600">
                    Affichage limité aux 500 visites les plus récentes ({appareilState.total} au
                    total).
                  </p>
                ) : null}

                <Accordion type="multiple" className="space-y-2">
                  {appareilState.visits.map((visit) => {
                    const contrat = (
                      Array.isArray(visit.reservesContrat) ? visit.reservesContrat : []
                    ).map((line) => toLine(line, "contrat"));
                    const proprietaire = (
                      Array.isArray(visit.reservesProprietaire) ? visit.reservesProprietaire : []
                    ).map((line) => toLine(line, "proprietaire"));

                    return (
                      <AccordionItem
                        key={visit._id}
                        value={String(visit._id)}
                        className="rounded-lg border px-3"
                      >
                        <AccordionTrigger className="py-3 hover:no-underline">
                          <div className="flex flex-1 flex-col gap-2 text-left sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:pr-4">
                            <div>
                              <div className="font-medium">{formatDate(visit.dateVisite)}</div>
                              <div className="text-xs font-normal text-muted-foreground">
                                {[
                                  visit.exercice ? "Exercice " + visit.exercice : null,
                                  visit.typeDeDiag,
                                ]
                                  .filter(Boolean)
                                  .join(" · ") || "—"}
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge variant="secondary">{contrat.length} contrat</Badge>
                              <Badge variant="outline">{proprietaire.length} propriétaire</Badge>
                            </div>
                          </div>
                        </AccordionTrigger>
                        <AccordionContent className="pt-1">
                          <ReserveLinesTable
                            columns={appareilColumns}
                            rows={[...contrat, ...proprietaire]}
                            getRowKey={(line, index) =>
                              String(visit._id) + "-" + line.type + "-" + index
                            }
                            emptyMessage="Aucune réserve pour cette visite."
                          />
                        </AccordionContent>
                      </AccordionItem>
                    );
                  })}
                </Accordion>
              </div>
            )
          ) : (
            <>
              <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                <TabsList className="grid w-full max-w-md grid-cols-2">
                  <TabsTrigger value="contrat">
                    Réserves contrat ({contratLines.length})
                  </TabsTrigger>
                  <TabsTrigger value="proprietaire">
                    Travaux propriétaire ({proprietaireLines.length})
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="contrat" className="mt-3">
                  <ReserveLinesTable
                    columns={contratColumns}
                    rows={contratLines}
                    getRowKey={(_line, index) => "contrat-" + index}
                    emptyMessage="Aucune réserve contrat."
                  />
                </TabsContent>

                <TabsContent value="proprietaire" className="mt-3">
                  <ReserveLinesTable
                    columns={proprietaireColumns}
                    rows={proprietaireLines}
                    getRowKey={(_line, index) => "proprietaire-" + index}
                    emptyMessage="Aucune réserve propriétaire."
                  />
                </TabsContent>
              </Tabs>

              <p className="mt-4 text-xs text-muted-foreground">{VERIFIED_STATUS_HINT}</p>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
