import { useState, useEffect, useRef } from "react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandInput,
  CommandList,
  CommandItem,
} from "@/components/ui/command";
import { X, ArrowDown, Search } from "lucide-react";

export const MultiSelectFilterSimple = ({
  options = [],
  selectedOptions = [],
  placeholder = "",
  icon = null,
  filterOpen,
  filterLoading,
  onToggle,
  onSelectOption,
  onClear,
  onSearchChange,
  searchValue: externalSearchValue,
}) => {
  const [filteredOptions, setFilteredOptions] = useState([]);
  const [internalSearchValue, setInternalSearchValue] = useState("");
  const inputRef = useRef(null);
  const popoverRef = useRef(null);
  const isDirty = useRef(false);

  // Utiliser la valeur de recherche externe si elle est fournie
  const searchValue =
    externalSearchValue !== undefined
      ? externalSearchValue
      : internalSearchValue;

  // Réinitialiser l'état quand le filtre s'ouvre
  useEffect(() => {
    if (filterOpen) {
      isDirty.current = false;
      const focusTimer = setTimeout(() => {
        if (inputRef.current) {
          inputRef.current.focus();
        }
      }, 150);

      return () => clearTimeout(focusTimer);
    }
  }, [filterOpen]);

  // Normalisation: minuscules, accents retirés, espaces multiples compactés
  const normalize = (s) =>
    String(s ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();

  // Effet pour filtrer les options en fonction de la recherche
  useEffect(() => {
    if (!options || !Array.isArray(options) || options.length === 0) {
      setFilteredOptions([]);
      return;
    }

    const allSortedOptions = [...options].sort((a, b) =>
      normalize(a).localeCompare(normalize(b), "fr", { sensitivity: "base" })
    );

    const query = searchValue || "";
    const nq = normalize(query);

    if (!nq) {
      setFilteredOptions(allSortedOptions);
    } else {
      isDirty.current = true;
      const filtered = allSortedOptions.filter((option) =>
        normalize(option).includes(nq)
      );
      setFilteredOptions(filtered);
    }
  }, [options, searchValue]);

  // Gérer le changement de valeur de recherche
  const handleSearchValueChange = (value) => {
    setInternalSearchValue(value);
    if (onSearchChange) {
      onSearchChange(value);
    }
  };

  // S'assurer que les options filtrées sont mises à jour si les options changent
  useEffect(() => {
    if (!isDirty.current) {
      // Trier TOUTES les options et les afficher toutes (pas de limitation)
      const allSortedOptions = [...options].sort((a, b) => {
        const strA = String(a).toLowerCase();
        const strB = String(b).toLowerCase();
        return strA.localeCompare(strB, 'fr', { sensitivity: 'base' });
      });
      setFilteredOptions(allSortedOptions);
    }
  }, [options]);

  return (
    <div className="w-full" ref={popoverRef}>
      <Popover open={filterOpen} onOpenChange={onToggle}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            className="w-full justify-between overflow-hidden h-10"
          >
            <div className="flex items-center space-x-1 truncate text-sm">
              {icon}
              {selectedOptions.length > 0 ? (
                <div className="flex flex-wrap items-center gap-1">
                  {selectedOptions.map((option) => (
                    <span
                      key={option}
                      className="flex items-center space-x-1 rounded bg-blue-100 text-blue-700 px-2 py-0.5 text-xs font-medium"
                    >
                      <span className="truncate">{option}</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectOption(option);
                        }}
                        className="ml-1 hover:text-red-500"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              ) : (
                <span className="truncate">{placeholder}</span>
              )}
            </div>
            <ArrowDown className="h-4 w-4 opacity-50" />
          </Button>
        </PopoverTrigger>

        <PopoverContent
          className="w-[--radix-popover-trigger-width] p-0"
          side="bottom"
          align="start"
          onOpenAutoFocus={(e) => {
            // Empêcher le focus automatique par défaut de Radix
            // pour pouvoir appliquer notre propre focus
            e.preventDefault();
          }}
        >
          {/* Désactiver le filtrage interne de cmdk: on filtre nous-mêmes */}
          <Command shouldFilter={false}>
            <div className="flex items-center border-b px-2">
              <Search className="mr-1 h-4 w-4 shrink-0 opacity-50" />
              <CommandInput
                ref={inputRef}
                placeholder="Rechercher..."
                className="h-8 border-none bg-transparent py-1 text-sm outline-none"
                onValueChange={handleSearchValueChange}
                value={searchValue}
                autoFocus={true}
              />
            </div>

            {filterLoading ? (
              <div className="py-3 text-center text-muted-foreground text-sm">
                <span className="animate-spin inline-block mr-2 w-4 h-4 border-2 border-t-transparent border-gray-400 rounded-full" />
                Chargement...
              </div>
            ) : filteredOptions.length === 0 ? (
              <p className="py-3 text-center text-sm text-muted-foreground">
                {options.length === 0
                  ? "Aucune option disponible"
                  : "Aucun résultat trouvé"}
              </p>
            ) : (
              <CommandList className="max-h-40 overflow-auto">
                {filteredOptions.map((option, index) => (
                  <CommandItem
                    key={index}
                    value={String(option)} // valeur explicite pour cmdk
                    onSelect={() => onSelectOption(option)}
                    className="flex items-center px-2 py-1 text-sm"
                  >
                    <div
                      className={`mr-2 flex h-4 w-4 items-center justify-center rounded-sm border transition-colors
                      ${selectedOptions.includes(option)
                          ? "bg-blue-500 border-blue-500 text-white"
                          : "border-muted-foreground opacity-50"
                        }`}
                    >
                      {selectedOptions.includes(option) && (
                        <svg
                          width="8"
                          height="8"
                          viewBox="0 0 10 10"
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg"
                        >
                          <path
                            d="M8.33334 2.5L3.75 7.08333L1.66667 5"
                            stroke="white"
                            strokeWidth="1"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      )}
                    </div>
                    <span className="text-sm">{option}</span>
                  </CommandItem>
                ))}
                {(() => {
                  // Plus besoin de calculer les options non affichées car on affiche tout
                  return null;
                })()}
              </CommandList>
            )}

            {selectedOptions.length > 0 && (
              <div className="border-t p-1">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 w-full justify-center text-sm"
                  onClick={(e) => {
                    e.preventDefault();
                    onClear();
                  }}
                >
                  <X className="mr-1 h-3 w-3" />
                  Effacer
                </Button>
              </div>
            )}
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
};