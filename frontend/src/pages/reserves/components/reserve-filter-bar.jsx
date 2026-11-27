import React, { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { CalendarRange, ListFilter, RotateCcw, Search, X } from "lucide-react";
import { RESERVE_STATUS_OPTIONS } from "../shared/status-labels";

const MAX_VISIBLE_OPTIONS = 300;

/**
 * Filtre multi-sélection recherchable (popover + cases à cocher).
 *
 * @param {{label: string, options: string[], selected: string[], onChange: (values: string[]) => void, placeholder?: string, testId?: string}} props
 */
function MultiSelectFilter({ label, options = [], selected = [], onChange, placeholder, testId }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    const source = term
      ? options.filter((option) => String(option).toLowerCase().includes(term))
      : options;

    return source.slice(0, MAX_VISIBLE_OPTIONS);
  }, [options, search]);

  const toggleValue = (value) => {
    const isSelected = selected.includes(value);
    onChange(isSelected ? selected.filter((entry) => entry !== value) : [...selected, value]);
  };

  const hasOptions = options.length > 0;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className="justify-between gap-2 font-normal"
          disabled={!hasOptions}
          data-testid={testId}
        >
          <span className="truncate">{label}</span>
          {selected.length > 0 ? (
            <Badge className="ml-1 bg-blue-600 text-white">{selected.length}</Badge>
          ) : (
            <ListFilter className="h-4 w-4 opacity-50" />
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-0" align="start">
        <div className="p-2 border-b">
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={placeholder || `Rechercher dans « ${label} »`}
            className="h-8"
          />
        </div>
        <div className="max-h-64 overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <p className="text-sm text-muted-foreground p-2">Aucune valeur disponible.</p>
          ) : (
            filtered.map((option) => (
              <label
                key={option}
                className="flex items-center gap-2 px-1 py-1 rounded hover:bg-muted cursor-pointer text-sm"
              >
                <Checkbox
                  checked={selected.includes(option)}
                  onCheckedChange={() => toggleValue(option)}
                />
                <span className="truncate">{option || "(vide)"}</span>
              </label>
            ))
          )}
        </div>
        {selected.length > 0 && (
          <div className="border-t p-2">
            <Button variant="ghost" size="sm" className="w-full" onClick={() => onChange([])}>
              <X className="mr-1 h-3 w-3" /> Effacer « {label} »
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

/**
 * Barre de filtres de l'espace « Réserves » (filtrage côté serveur).
 *
 * @param {{facets: object, filters: object, setFilter: Function, resetFilters: Function, activeFilterCount: number, showPrestataire: boolean, showAdherent: boolean}} props
 */
export function ReserveFilterBar({
  facets = {},
  filters = {},
  setFilter,
  resetFilters,
  activeFilterCount = 0,
  showPrestataire = true,
  showAdherent = true,
}) {
  const selectedStatuses = filters.statut || [];

  const toggleStatus = (value) => {
    const isSelected = selectedStatuses.includes(value);
    setFilter(
      "statut",
      isSelected
        ? selectedStatuses.filter((entry) => entry !== value)
        : [...selectedStatuses, value],
    );
  };

  return (
    <div className="space-y-3 rounded-lg border bg-white p-3">
      <div className="flex flex-wrap items-center gap-2">
        <MultiSelectFilter
          label="Résidence"
          options={facets.residence || []}
          selected={filters.residence || []}
          onChange={(values) => setFilter("residence", values)}
        />
        <MultiSelectFilter
          label="Localisation"
          options={facets.localisation || []}
          selected={filters.localisation || []}
          onChange={(values) => setFilter("localisation", values)}
        />
        <MultiSelectFilter
          label="Ville"
          options={facets.ville || []}
          selected={filters.ville || []}
          onChange={(values) => setFilter("ville", values)}
        />
        <MultiSelectFilter
          label="Code postal"
          options={facets.cp || []}
          selected={filters.cp || []}
          onChange={(values) => setFilter("cp", values)}
        />
        {showPrestataire && (
          <MultiSelectFilter
            label="Prestataire"
            options={facets.prestataire || []}
            selected={filters.prestataire || []}
            onChange={(values) => setFilter("prestataire", values)}
          />
        )}
        {showAdherent && (
          <MultiSelectFilter
            label="Adhérent"
            options={facets.adherent || []}
            selected={filters.adherent || []}
            onChange={(values) => setFilter("adherent", values)}
          />
        )}
        <MultiSelectFilter
          label="Exercice"
          options={facets.exercice || []}
          selected={filters.exercice || []}
          onChange={(values) => setFilter("exercice", values)}
        />
        <MultiSelectFilter
          label="Type de diagnostic"
          options={facets.typeDeDiag || []}
          selected={filters.typeDeDiag || []}
          onChange={(values) => setFilter("typeDeDiag", values)}
        />

        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" className="justify-between gap-2 font-normal">
              <span>Période de visite</span>
              {filters.dateVisiteFrom || filters.dateVisiteTo ? (
                <Badge className="ml-1 bg-blue-600 text-white">
                  {[filters.dateVisiteFrom, filters.dateVisiteTo].filter(Boolean).length}
                </Badge>
              ) : (
                <CalendarRange className="h-4 w-4 opacity-50" />
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-72 space-y-3" align="start">
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Du</Label>
              <Input
                type="date"
                value={filters.dateVisiteFrom || ""}
                onChange={(event) => setFilter("dateVisiteFrom", event.target.value)}
                className="h-8"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Au</Label>
              <Input
                type="date"
                value={filters.dateVisiteTo || ""}
                onChange={(event) => setFilter("dateVisiteTo", event.target.value)}
                className="h-8"
              />
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="w-full"
              onClick={() => {
                setFilter("dateVisiteFrom", "");
                setFilter("dateVisiteTo", "");
              }}
            >
              <X className="mr-1 h-3 w-3" /> Effacer la période
            </Button>
          </PopoverContent>
        </Popover>

        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" className="justify-between gap-2 font-normal">
              <span>Statut des réserves</span>
              {selectedStatuses.length > 0 ? (
                <Badge className="ml-1 bg-blue-600 text-white">{selectedStatuses.length}</Badge>
              ) : (
                <Search className="h-4 w-4 opacity-50" />
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-72 p-2 space-y-1" align="start">
            {RESERVE_STATUS_OPTIONS.map((option) => (
              <label
                key={option.value}
                className="flex items-center gap-2 px-1 py-1 rounded hover:bg-muted cursor-pointer text-sm"
              >
                <Checkbox
                  checked={selectedStatuses.includes(option.value)}
                  onCheckedChange={() => toggleStatus(option.value)}
                />
                <span>{option.label}</span>
              </label>
            ))}
          </PopoverContent>
        </Popover>

        <div className="flex-1" />

        <Button
          variant="ghost"
          onClick={resetFilters}
          disabled={activeFilterCount === 0}
          className="gap-1"
        >
          <RotateCcw className="h-4 w-4" />
          Réinitialiser{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
        </Button>
      </div>
    </div>
  );
}
