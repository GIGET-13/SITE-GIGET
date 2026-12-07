import { Datatable } from "@/components/datatable/datatable";
import { ExtensionRenderer } from "@/components/datatable/renderers/extension-renderer";
import {
  SelectionHeaderRenderer,
  SelectionRenderer,
} from "@/components/datatable/renderers/selection-renderer";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SelectionProvider } from "@/context/datatable/selection-context";
import { resolveAuthUser } from "@/utils/auth-kit";
import { Eye, RefreshCcw, ShieldAlert } from "lucide-react";
import React, { useCallback, useMemo, useState } from "react";
import useAuthUser from "react-auth-kit/hooks/useAuthUser";
import { ReserveBulkActions } from "./components/reserve-actions";
import { ReserveDetailDialog } from "./components/reserve-detail-dialog";
import { ReserveFilterBar } from "./components/reserve-filter-bar";
import { ReserveStatsCards } from "./components/reserve-stats-cards";
import { ResidenceComparison } from "./components/residence-comparison";
import { usePaginatedReserves } from "./shared/use-paginated-reserves";

const PRESTATAIRE_ROLES = ["Prestataire", "Sous-Prestataire"];
const ADMIN_ROLE = "Administrateur";
const CONSULTANT_ROLE = "Consultant";

const RAPPORT_STATUS_LABELS = {
  0: "En attente",
  1: "Validé (mail)",
  3: "Validé",
  7: "Modifications consultant",
  8: "Modifications",
};

/** Tri par défaut de la vue « Par appareil » : visite la plus récente d'abord. */
const APPAREIL_INITIAL_SORT = { key: "derniereVisite", direction: "desc" };

function formatDate(value) {
  if (!value) {
    return "—";
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("fr-FR");
}

function formatAmount(value) {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
}

function selectionColumn({ headerLabel = "" } = {}) {
  return {
    key: "selection",
    header: ({ filteredRowIds }) => (
      <div title={headerLabel || undefined}>
        <SelectionHeaderRenderer filteredRowIds={filteredRowIds} />
      </div>
    ),
    sortable: false,
    width: "w-[40px]",
    render: (_value, row) => <SelectionRenderer row={row} />,
  };
}

/** Numéro d'appareil (n° d'installation) mis en avant en bleu. */
function renderNumInstallation(value) {
  if (!value) {
    return <span className="text-xs text-muted-foreground">—</span>;
  }

  return <span className="text-sm font-semibold text-blue-600">N° {value}</span>;
}

/**
 * Espace « Réserves » (lecture seule) des prestataires, des adhérents, des
 * administrateurs et des consultants : consultation, filtres, sélection
 * multiple, téléchargement des classeurs et PDF, export Excel et comparaison des
 * résidences. Les administrateurs et les consultants voient l'intégralité des
 * réserves, les autres leur périmètre (calculé côté serveur).
 *
 * @returns {JSX.Element}
 */
export function ReservesPage() {
  const auth = resolveAuthUser(useAuthUser());
  const viewer = useMemo(() => ({ _id: auth?._id, role: auth?.role }), [auth?._id, auth?.role]);

  const isPrestataire = PRESTATAIRE_ROLES.includes(auth?.role);
  const isAdherent = auth?.role === "Adhérent";
  const isAdmin = auth?.role === ADMIN_ROLE;
  const isConsultant = auth?.role === CONSULTANT_ROLE;
  // L'administrateur et le consultant voient l'intégralité des réserves.
  const seesAllReserves = isAdmin || isConsultant;
  const isAllowed = Boolean(auth?._id) && (isPrestataire || isAdherent || seesAllReserves);

  const [activeTab, setActiveTab] = useState("visites");
  const [detail, setDetail] = useState({ open: false, mode: "visite", row: null });

  // L'onglet « Comparer les résidences » s'appuie sur le résumé de la vue
  // « visites » : ce chargement doit donc rester actif sur cet onglet.
  const visitReserves = usePaginatedReserves({
    viewer,
    view: "visites",
    enabled: isAllowed && activeTab !== "appareils",
  });
  const appareilReserves = usePaginatedReserves({
    viewer,
    view: "appareils",
    enabled: isAllowed && activeTab === "appareils",
    initialSort: APPAREIL_INITIAL_SORT,
  });

  const current = activeTab === "appareils" ? appareilReserves : visitReserves;

  const openDetail = useCallback((row, mode) => {
    setDetail({ open: true, mode, row });
  }, []);

  const visitColumns = useMemo(
    () => [
      selectionColumn({ headerLabel: "Sélectionner les visites de cette page" }),
      {
        key: "dateVisite",
        header: "Visite",
        sortable: true,
        width: "w-[130px]",
        render: (value, row) => (
          <div className="text-sm">
            <div>{formatDate(value)}</div>
            <div className="text-xs text-muted-foreground">Exercice {row.exercice || "—"}</div>
          </div>
        ),
      },
      {
        key: "residency",
        header: "Résidence",
        sortable: true,
        width: "min-w-[180px]",
        wrap: true,
        render: (value, row) => (
          <div className="whitespace-normal break-words">
            <div className="font-medium">{value || "—"}</div>
            {row.localisation ? (
              <div className="text-xs text-muted-foreground">{row.localisation}</div>
            ) : null}
            {row.numInstallation ? (
              <div className="mt-0.5">{renderNumInstallation(row.numInstallation)}</div>
            ) : null}
          </div>
        ),
      },
      {
        key: "adresse",
        header: "Adresse",
        sortable: false,
        width: "min-w-[200px]",
        wrap: true,
        render: (value, row) => (
          <div className="whitespace-normal break-words text-sm">
            <div>{value || "—"}</div>
            {row.suiteAdresse ? (
              <div className="text-muted-foreground">{row.suiteAdresse}</div>
            ) : null}
            <div className="text-xs text-muted-foreground">
              {[row.cp, row.ville].filter(Boolean).join(" ")}
            </div>
          </div>
        ),
      },
      {
        key: "adherentUsername",
        header: "Adhérent / Prestataire",
        sortable: true,
        width: "min-w-[150px]",
        wrap: true,
        render: (_value, row) => (
          <div className="space-y-0.5">
            <div className="text-sm font-semibold">{row.adherentUsername || "—"}</div>
            {row.prestataireUsername ? (
              <div className="text-xs text-muted-foreground">{row.prestataireUsername}</div>
            ) : null}
          </div>
        ),
      },
      {
        key: "typeDeDiag",
        header: "Type",
        sortable: true,
        width: "min-w-[140px]",
        render: (value, row) => (
          <div className="text-sm">
            <div>{value || "—"}</div>
            <Badge variant="outline" className="mt-1">
              {RAPPORT_STATUS_LABELS[row.rapportStatus] || "Statut inconnu"}
            </Badge>
          </div>
        ),
      },
      {
        key: "nbContrat",
        header: "Réserves contrat",
        sortable: true,
        width: "w-[150px]",
        render: (value, row) => (
          <div className="space-y-1">
            <div className="text-sm font-medium">
              {row.nbContratLevees} / {value} levées
            </div>
            <Progress
              value={value > 0 ? Math.round((row.nbContratLevees / value) * 100) : 0}
              className="h-2"
            />
          </div>
        ),
      },
      {
        key: "nbProprietaire",
        header: "Propriétaire",
        sortable: true,
        width: "w-[150px]",
        render: (value, row) => (
          <div className="space-y-1">
            <div className="text-sm font-medium">
              {row.nbDevisEmis} / {value} devis
            </div>
            <Progress
              value={value > 0 ? Math.round((row.nbDevisEmis / value) * 100) : 0}
              className="h-2 bg-amber-100"
            />
          </div>
        ),
      },
      {
        key: "montantHTTotal",
        header: "Montant HT",
        sortable: true,
        width: "w-[110px]",
        render: (value) => <span className="text-sm">{formatAmount(value)}</span>,
      },
      {
        key: "rapportExtensions",
        header: "Fichiers",
        sortable: false,
        width: "w-[110px]",
        render: (extensions) => (
          <div className="flex flex-wrap gap-1">
            {(extensions || []).map((extension) => (
              <ExtensionRenderer key={extension} ext={extension} />
            ))}
          </div>
        ),
      },
      {
        key: "actions",
        header: "Détail",
        sortable: false,
        width: "w-[90px]",
        render: (_value, row) => (
          <Button
            variant="outline"
            size="sm"
            className="gap-1"
            onClick={() => openDetail(row, "visite")}
          >
            <Eye className="h-3 w-3" /> Voir
          </Button>
        ),
      },
    ],
    [openDetail],
  );

  const appareilColumns = useMemo(
    () => [
      selectionColumn({
        headerLabel:
          "La sélection porte sur l'appareil : toutes les visites rattachées seront incluses dans l'export",
      }),
      {
        key: "numInstallation",
        header: "N° appareil",
        sortable: true,
        width: "min-w-[140px]",
        render: (value) => renderNumInstallation(value),
      },
      {
        key: "derniereVisite",
        header: "Dernière visite",
        sortable: true,
        width: "w-[140px]",
        render: (value) => <span className="text-sm">{formatDate(value)}</span>,
      },
      {
        key: "residence",
        header: "Résidence",
        sortable: true,
        width: "min-w-[180px]",
        wrap: true,
        render: (value, row) => (
          <div className="whitespace-normal break-words">
            <div className="font-medium">{value || "—"}</div>
            {row.localisation ? (
              <div className="text-xs text-muted-foreground">{row.localisation}</div>
            ) : null}
          </div>
        ),
      },
      {
        key: "adresse",
        header: "Adresse",
        sortable: false,
        width: "min-w-[200px]",
        wrap: true,
        render: (value, row) => (
          <div className="whitespace-normal break-words text-sm">
            <div>{value || "—"}</div>
            {row.suiteAdresse ? (
              <div className="text-muted-foreground">{row.suiteAdresse}</div>
            ) : null}
            <div className="text-xs text-muted-foreground">
              {[row.cp, row.ville].filter(Boolean).join(" ")}
            </div>
          </div>
        ),
      },
      {
        key: "adherentUsername",
        header: "Adhérent / Prestataire",
        sortable: true,
        width: "min-w-[150px]",
        wrap: true,
        render: (_value, row) => (
          <div className="space-y-0.5">
            <div className="text-sm font-semibold">{row.adherentUsername || "—"}</div>
            {row.prestataireUsername ? (
              <div className="text-xs text-muted-foreground">{row.prestataireUsername}</div>
            ) : null}
          </div>
        ),
      },
      {
        key: "visites",
        header: "Visites",
        sortable: true,
        width: "w-[100px]",
        render: (value) => <span className="text-sm font-medium">{value || 0}</span>,
      },
      {
        key: "nbContrat",
        header: "Réserves contrat",
        sortable: true,
        width: "w-[150px]",
        render: (value, row) => (
          <div className="space-y-1">
            <div className="text-sm font-medium">
              {row.nbContratLevees} / {value} levées
            </div>
            <Progress
              value={value > 0 ? Math.round((row.nbContratLevees / value) * 100) : 0}
              className="h-2"
            />
          </div>
        ),
      },
      {
        key: "nbProprietaire",
        header: "Propriétaire",
        sortable: true,
        width: "w-[150px]",
        render: (value, row) => (
          <div className="space-y-1">
            <div className="text-sm font-medium">
              {row.nbDevisEmis} / {value} devis
            </div>
            <Progress
              value={value > 0 ? Math.round((row.nbDevisEmis / value) * 100) : 0}
              className="h-2 bg-amber-100"
            />
          </div>
        ),
      },
      {
        key: "montantHTTotal",
        header: "Montant HT",
        sortable: true,
        width: "w-[110px]",
        render: (value) => <span className="text-sm">{formatAmount(value)}</span>,
      },
      {
        key: "actions",
        header: "Détail",
        sortable: false,
        width: "w-[90px]",
        render: (_value, row) => (
          <Button
            variant="outline"
            size="sm"
            className="gap-1"
            onClick={() => openDetail(row, "appareil")}
            disabled={!row.numInstallation}
            title={
              row.numInstallation
                ? "Voir toutes les réserves de cet appareil"
                : "Aucun n° d'appareil renseigné"
            }
          >
            <Eye className="h-3 w-3" /> Voir
          </Button>
        ),
      },
    ],
    [openDetail],
  );

  if (!auth?._id) {
    return null;
  }

  if (!isAllowed) {
    return (
      <div className="px-4 py-6">
        <Alert variant="destructive" className="max-w-xl">
          <ShieldAlert className="h-4 w-4" />
          <AlertTitle>Accès non autorisé</AlertTitle>
          <AlertDescription>
            Cet espace est réservé aux prestataires, aux adhérents, aux consultants et aux
            administrateurs.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  const scopeLabel = seesAllReserves
    ? isConsultant
      ? "Toutes les réserves — vue consultant"
      : "Toutes les réserves — vue administrateur"
    : isPrestataire
      ? `Mes réserves — ${auth?.username || "prestataire"}`
      : `Réserves de mes prestataires — ${auth?.username || "adhérent"}`;

  return (
    <div className="px-4 py-6 space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Réserves</h1>
          <p className="text-sm text-muted-foreground">{scopeLabel}</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="gap-2 self-start"
          onClick={() => current.refresh()}
          disabled={current.isLoading}
        >
          <RefreshCcw className="h-4 w-4" />
          Actualiser
        </Button>
      </div>

      <ReserveStatsCards
        globalStats={current.summary.global}
        isPrestataire={isPrestataire}
        isAdmin={seesAllReserves}
        loading={!current.loaded}
      />

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid w-full max-w-2xl grid-cols-3">
          <TabsTrigger value="visites">Par visite</TabsTrigger>
          <TabsTrigger value="appareils">Par appareil</TabsTrigger>
          <TabsTrigger value="comparaison">Comparer les résidences</TabsTrigger>
        </TabsList>

        <ReserveFilterBar
          facets={current.facets}
          filters={current.filters}
          setFilter={current.setFilter}
          resetFilters={current.resetFilters}
          activeFilterCount={current.activeFilterCount}
          showPrestataire={isAdherent || seesAllReserves}
          showAdherent={isPrestataire || seesAllReserves}
        />

        <TabsContent value="visites" className="space-y-4">
          <SelectionProvider data={visitReserves.rows}>
            <Datatable
              title="Réserves par visite"
              columns={visitColumns}
              data={visitReserves.rows}
              serverSide
              showFilters={false}
              externalFilterOptions={visitReserves.facets}
              filters={visitReserves.filters}
              onFiltersChange={visitReserves.onFiltersChange}
              searchQuery={visitReserves.searchQuery}
              onSearchQueryChange={visitReserves.onSearchQueryChange}
              sortConfig={visitReserves.sortConfig}
              onSortChange={visitReserves.onSortChange}
              pagination={visitReserves.pagination}
              onPageChange={visitReserves.onPageChange}
              onPageSizeChange={visitReserves.onPageSizeChange}
              loading={visitReserves.isLoading || !visitReserves.loaded}
              loadingSkeleton
              minTableWidth="1180px"
              defaultPageSize={20}
              customSearchPlaceholder="Rechercher une résidence, une adresse, un n° d'installation, une réserve…"
              actions={(selectedIds) => (
                <ReserveBulkActions
                  rows={visitReserves.rows}
                  selectedIds={selectedIds}
                  view="visites"
                />
              )}
            />
          </SelectionProvider>
        </TabsContent>

        <TabsContent value="appareils" className="space-y-4">
          <SelectionProvider data={appareilReserves.rows}>
            <Datatable
              title="Réserves par appareil"
              columns={appareilColumns}
              data={appareilReserves.rows}
              serverSide
              showFilters={false}
              externalFilterOptions={appareilReserves.facets}
              filters={appareilReserves.filters}
              onFiltersChange={appareilReserves.onFiltersChange}
              searchQuery={appareilReserves.searchQuery}
              onSearchQueryChange={appareilReserves.onSearchQueryChange}
              sortConfig={appareilReserves.sortConfig}
              onSortChange={appareilReserves.onSortChange}
              pagination={appareilReserves.pagination}
              onPageChange={appareilReserves.onPageChange}
              onPageSizeChange={appareilReserves.onPageSizeChange}
              loading={appareilReserves.isLoading || !appareilReserves.loaded}
              loadingSkeleton
              minTableWidth="1120px"
              defaultPageSize={20}
              customSearchPlaceholder="Rechercher un n° d'appareil, une adresse, une résidence, une réserve…"
              actions={(selectedIds) => (
                <ReserveBulkActions
                  rows={appareilReserves.rows}
                  selectedIds={selectedIds}
                  view="appareils"
                />
              )}
            />
          </SelectionProvider>
        </TabsContent>

        <TabsContent value="comparaison">
          <ResidenceComparison parResidence={visitReserves.summary.parResidence || []} />
        </TabsContent>
      </Tabs>

      <ReserveDetailDialog
        open={detail.open}
        onOpenChange={(open) => setDetail((previous) => ({ ...previous, open }))}
        mode={detail.mode}
        row={detail.row}
        viewer={viewer}
        viewerLabel={scopeLabel}
      />
    </div>
  );
}
