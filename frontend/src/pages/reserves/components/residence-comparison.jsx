import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Building2, X } from "lucide-react";
import React, { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const MAX_RESIDENCES = 6;

function formatAmount(value) {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
}

function formatDate(value) {
  if (!value) {
    return "—";
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("fr-FR");
}

function ratio(done, total) {
  return total > 0 ? `${Math.round((done / total) * 100)} %` : "—";
}

const ROWS = [
  { key: "visites", label: "Visites", render: (entry) => entry.visites },
  { key: "contrat", label: "Réserves contrat", render: (entry) => entry.contrat },
  {
    key: "contratLevees",
    label: "Contrat levées",
    render: (entry) => `${entry.contratLevees} (${ratio(entry.contratLevees, entry.contrat)})`,
  },
  { key: "proprietaire", label: "Réserves propriétaire", render: (entry) => entry.proprietaire },
  {
    key: "devisEmis",
    label: "Devis émis",
    render: (entry) => `${entry.devisEmis} (${ratio(entry.devisEmis, entry.proprietaire)})`,
  },
  { key: "montantHT", label: "Montant HT", render: (entry) => formatAmount(entry.montantHT) },
  {
    key: "derniereVisite",
    label: "Dernière visite",
    render: (entry) => formatDate(entry.derniereVisite),
  },
];

/**
 * Onglet « Comparer les résidences » : sélection de 2 à 6 résidences puis
 * comparaison côte à côte des indicateurs issus du résumé serveur.
 *
 * @param {{parResidence: object[]}} props
 */
export function ResidenceComparison({ parResidence = [] }) {
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState([]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    const source = term
      ? parResidence.filter((entry) =>
          String(entry.residence || "")
            .toLowerCase()
            .includes(term),
        )
      : parResidence;

    return source.slice(0, 400);
  }, [parResidence, search]);

  const selectedEntries = useMemo(
    () =>
      selected
        .map((residence) => parResidence.find((entry) => entry.residence === residence))
        .filter(Boolean),
    [parResidence, selected],
  );

  const toggleResidence = (residence) => {
    setSelected((previous) => {
      if (previous.includes(residence)) {
        return previous.filter((entry) => entry !== residence);
      }
      if (previous.length >= MAX_RESIDENCES) {
        return previous;
      }
      return [...previous, residence];
    });
  };

  const chartData = selectedEntries.map((entry) => ({
    residence: String(entry.residence || "").slice(0, 22),
    Contrat: entry.contrat,
    "Contrat levées": entry.contratLevees,
    Propriétaire: entry.proprietaire,
    "Devis émis": entry.devisEmis,
  }));

  return (
    <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
      <Card className="h-fit">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Building2 className="h-4 w-4" />
            Résidences ({parResidence.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Rechercher une résidence"
            className="h-8"
          />
          <p className="text-xs text-muted-foreground">
            Sélectionnez jusqu'à {MAX_RESIDENCES} résidences à comparer.
          </p>
          <div className="max-h-[420px] overflow-y-auto space-y-1 pr-1">
            {filtered.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucune résidence pour ces filtres.</p>
            ) : (
              filtered.map((entry) => (
                <div
                  key={entry.residence}
                  className="flex items-center gap-2 rounded px-1 py-1 text-sm hover:bg-muted cursor-pointer"
                >
                  <Checkbox
                    checked={selected.includes(entry.residence)}
                    onCheckedChange={() => toggleResidence(entry.residence)}
                  />
                  <span className="flex-1 truncate">{entry.residence}</span>
                  <Badge variant="secondary">{entry.visites}</Badge>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      <div className="space-y-4">
        {selectedEntries.length < 2 ? (
          <Card>
            <CardContent className="p-6 text-sm text-muted-foreground">
              Sélectionnez au moins deux résidences pour afficher la comparaison.
            </CardContent>
          </Card>
        ) : (
          <>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Comparaison</h2>
              <Button variant="ghost" size="sm" onClick={() => setSelected([])} className="gap-1">
                <X className="h-4 w-4" /> Vider la sélection
              </Button>
            </div>

            <Card className="overflow-x-auto">
              <CardContent className="p-0">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/40">
                      <th className="text-left p-3 font-medium">Indicateur</th>
                      {selectedEntries.map((entry) => (
                        <th key={entry.residence} className="text-left p-3 font-medium">
                          {entry.residence}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {ROWS.map((row) => (
                      <tr key={row.key} className="border-b last:border-0">
                        <td className="p-3 text-muted-foreground">{row.label}</td>
                        {selectedEntries.map((entry) => (
                          <td key={`${row.key}-${entry.residence}`} className="p-3">
                            {row.render(entry)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Répartition des réserves</CardTitle>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="residence" />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="Contrat" fill="#0ea5e9" />
                    <Bar dataKey="Contrat levées" fill="#10b981" />
                    <Bar dataKey="Propriétaire" fill="#f59e0b" />
                    <Bar dataKey="Devis émis" fill="#6366f1" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
