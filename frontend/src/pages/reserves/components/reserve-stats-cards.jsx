import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { Building2, ClipboardList, FileText, Handshake, MapPin } from "lucide-react";
import React from "react";

function StatCard({ title, value, hint, icon: Icon }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
          {Icon ? <Icon className="h-4 w-4" /> : null}
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-semibold">{value}</div>
        {hint ? <p className="text-xs text-muted-foreground mt-1">{hint}</p> : null}
      </CardContent>
    </Card>
  );
}

/** Emplacement neutre affiché pendant le premier chargement des cartes. */
function StatCardSkeleton() {
  return (
    <Card>
      <CardHeader className="pb-2">
        <Skeleton className="h-4 w-28" />
      </CardHeader>
      <CardContent>
        <Skeleton className="h-7 w-16" />
        <Skeleton className="mt-2 h-3 w-32" />
      </CardContent>
    </Card>
  );
}

/**
 * Cartes d'indicateurs de l'espace « Réserves » (issues de `summary`).
 *
 * La carte « Montant HT » (devis propriétaire cumulés) a été retirée : la vue
 * « Comparer les résidences » reste le seul endroit où le montant est détaillé.
 * Un administrateur, qui voit tous les périmètres, obtient les deux compteurs
 * « Prestataires » et « Adhérents ».
 *
 * @param {{globalStats: object, isPrestataire: boolean, isAdmin: boolean, loading?: boolean}} props
 */
export function ReserveStatsCards({
  globalStats = {},
  isPrestataire = true,
  isAdmin = false,
  loading = false,
}) {
  const contrat = globalStats.contrat || 0;
  const contratLevees = globalStats.contratLevees || 0;
  const proprietaire = globalStats.proprietaire || 0;
  const devisEmis = globalStats.devisEmis || 0;

  const gridClassName = cn(
    "grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
    isAdmin ? "xl:grid-cols-6" : "xl:grid-cols-5",
  );

  if (loading) {
    return (
      <div className={gridClassName}>
        {Array.from({ length: isAdmin ? 6 : 5 }, (_, index) => `stat-skeleton-${index}`).map(
          (skeletonKey) => (
            <StatCardSkeleton key={skeletonKey} />
          ),
        )}
      </div>
    );
  }

  return (
    <div className={gridClassName}>
      <StatCard
        title="Visites"
        value={globalStats.visites || 0}
        hint="Rapports porteurs de réserves"
        icon={ClipboardList}
      />
      <StatCard
        title="Résidences"
        value={globalStats.residences || 0}
        hint="Résidences distinctes"
        icon={Building2}
      />
      <StatCard
        title="Réserves contrat"
        value={`${contratLevees}/${contrat}`}
        hint={
          contrat > 0
            ? `${Math.round((contratLevees / contrat) * 100)} % levées`
            : "Aucune réserve contrat"
        }
        icon={FileText}
      />
      <StatCard
        title="Devis propriétaire"
        value={`${devisEmis}/${proprietaire}`}
        hint={
          proprietaire > 0
            ? `${Math.round((devisEmis / proprietaire) * 100)} % émis`
            : "Aucune réserve propriétaire"
        }
        icon={MapPin}
      />
      {isAdmin ? (
        <>
          <StatCard
            title="Prestataires"
            value={globalStats.prestataires || 0}
            hint="Intervenants distincts"
            icon={Handshake}
          />
          <StatCard
            title="Adhérents"
            value={globalStats.adherents || 0}
            hint="Donneurs d'ordre distincts"
            icon={Handshake}
          />
        </>
      ) : (
        <StatCard
          title={isPrestataire ? "Adhérents" : "Prestataires"}
          value={isPrestataire ? globalStats.adherents || 0 : globalStats.prestataires || 0}
          hint={isPrestataire ? "Donneurs d'ordre distincts" : "Intervenants distincts"}
          icon={Handshake}
        />
      )}
    </div>
  );
}
