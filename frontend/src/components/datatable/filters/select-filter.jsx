import { useRef } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Command, CommandInput, CommandItem } from "@/components/ui/command";
import { ArrowDown, Search, X } from "lucide-react";

export const SelectFilter = ({
  options = [],
  selected = "",
  placeholder = "",
  icon = null,
  filterOpen,
  filterLoading,
  onToggle,
  onSelect,
  onClear,
}) => {
  const parentRef = useRef(null);

  // Préparer les options pour l'affichage
  const displayOptions = Array.isArray(options)
    ? options.map((opt) =>
        typeof opt === "object" && opt !== null
          ? opt
          : { value: String(opt), label: String(opt) }
      )
    : [];

  // Amélioration: s'assurer que selected est une chaîne pour la comparaison
  const selectedStr =
    selected !== undefined && selected !== null ? String(selected) : "";

  const selectedOption = displayOptions.find(
    (o) => String(o.value) === selectedStr
  );
  const selectedLabel = selectedOption ? selectedOption.label : selectedStr;

  const rowVirtualizer = useVirtualizer({
    count: displayOptions.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 32,
    overscan: 10,
  });

  return (
    <div className="w-full">
      <Popover open={filterOpen} onOpenChange={onToggle}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            className="w-full justify-between h-10 overflow-hidden"
          >
            <div className="flex items-center space-x-1 truncate text-sm">
              {icon}
              <span className="truncate">{selectedLabel || placeholder}</span>
            </div>
            {selected ? (
              <X
                onClick={(e) => {
                  e.stopPropagation();
                  onClear();
                }}
                className="h-4 w-4 opacity-50 cursor-pointer"
              />
            ) : (
              <ArrowDown className="h-4 w-4 opacity-50" />
            )}
          </Button>
        </PopoverTrigger>

        <PopoverContent
          className="w-[--radix-popover-trigger-width] p-0"
          side="bottom"
        >
          <Command>
            <div className="flex items-center border-b px-2">
              <Search className="mr-1 h-4 w-4 shrink-0 opacity-50" />
              <CommandInput
                placeholder="Rechercher..."
                className="h-8 border-none bg-transparent py-1 text-sm outline-none"
              />
            </div>

            {displayOptions.length === 0 ? (
              <p className="py-3 text-center text-sm text-muted-foreground">
                Aucune option disponible
              </p>
            ) : (
              <div
                ref={parentRef}
                className="max-h-40 overflow-auto relative"
                style={{ contain: "strict" }}
              >
                <div
                  style={{
                    height: `${rowVirtualizer.getTotalSize()}px`,
                    position: "relative",
                  }}
                >
                  {rowVirtualizer.getVirtualItems().map((virtualRow) => {
                    const option = displayOptions[virtualRow.index];
                    return (
                      <CommandItem
                        key={option.value}
                        className="flex items-center px-2 py-1 text-sm absolute left-0 right-0"
                        style={{
                          top: 0,
                          transform: `translateY(${virtualRow.start}px)`,
                        }}
                        onSelect={() => onSelect(option.value)}
                      >
                        <span className="text-sm">{option.label}</span>
                      </CommandItem>
                    );
                  })}
                </div>
              </div>
            )}
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
};
