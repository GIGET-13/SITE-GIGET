import React, { useState } from "react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import {
  Search,
  User,
  Mail,
  CalendarIcon,
  XCircle,
  ChevronUp,
  ChevronDown,
} from "lucide-react";

export const EmailToolbar = ({
  searchTerm,
  setSearchTerm,
  filterType,
  setFilterType,
  emailTypes,
  uniqueUsernames,
  filterAdherent,
  setFilterAdherent,
  selectedDate,
  setSelectedDate,
  hideEmailTypeFilter = false,
  hideAdherentFilter = false,
  hideDateFilter = false,
  hideToggleButton = false, // Nouveau prop pour cacher le bouton toggle
}) => {
  const [isCollapsed, setIsCollapsed] = useState(false);

  return (
    <div className="bg-gray-50 border-b border-gray-200">
      {/* En-tête toujours visible avec bouton pour plier/déplier */}
      <div className="p-3 flex items-center justify-between">
        <div
          className={`relative ${hideToggleButton ? "w-full" : "flex-grow"}`}
        >
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            type="search"
            placeholder="Rechercher un email..."
            className="pl-10 w-full h-10 rounded-md border-gray-300 focus:border-blue-500 focus:ring-blue-500 bg-white"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        {!hideToggleButton && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="ml-2 flex items-center gap-1"
            title={isCollapsed ? "Déplier les filtres" : "Replier les filtres"}
          >
            {isCollapsed ? (
              <ChevronDown className="h-5 w-5" />
            ) : (
              <ChevronUp className="h-5 w-5" />
            )}
            <span className="sr-only">
              {isCollapsed ? "Déplier" : "Replier"}
            </span>
          </Button>
        )}
      </div>

      {/* Partie pliable */}
      <div
        className={`space-y-2 transition-all duration-300 ${
          isCollapsed || hideToggleButton
            ? "max-h-0 p-0 opacity-0 overflow-hidden"
            : "max-h-96 opacity-100 p-3"
        }`}
      >
        {!hideAdherentFilter &&
          filterAdherent !== undefined &&
          setFilterAdherent &&
          uniqueUsernames && (
            <Select value={filterAdherent} onValueChange={setFilterAdherent}>
              <SelectTrigger className="w-full h-10 rounded-md border-gray-300 bg-white">
                <User className="h-4 w-4 mr-2 text-gray-500" />
                <SelectValue placeholder="Filtrer par Destinataire" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous les destinataires</SelectItem>
                {uniqueUsernames.map((username) => (
                  <SelectItem key={username} value={username}>
                    {username}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

        {!hideEmailTypeFilter &&
          filterType !== undefined &&
          setFilterType &&
          emailTypes && (
            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger className="w-full h-10 rounded-md border-gray-300 bg-white">
                <Mail className="h-4 w-4 mr-2 text-gray-500" />
                <SelectValue placeholder="Filtrer par type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous les types</SelectItem>
                {emailTypes.map(
                  (type) =>
                    type !== "all" && (
                      <SelectItem key={type} value={type}>
                        {type}
                      </SelectItem>
                    )
                )}
              </SelectContent>
            </Select>
          )}

        {!hideDateFilter && selectedDate !== undefined && setSelectedDate && (
          <div className="flex gap-2 items-center">
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant={"outline"}
                  className={cn(
                    "w-full h-10 justify-start text-left font-normal rounded-md border-gray-300 bg-white",
                    !selectedDate && "text-gray-500"
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {selectedDate ? (
                    format(selectedDate, "PPP", { locale: fr })
                  ) : (
                    <span>Choisir une date</span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={selectedDate}
                  onSelect={setSelectedDate}
                  initialFocus
                  locale={fr}
                />
              </PopoverContent>
            </Popover>
            {selectedDate && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setSelectedDate(null)}
                className="text-red-500 hover:text-red-700 h-9 w-9 shrink-0"
                title="Effacer la date"
              >
                <XCircle className="h-5 w-5" />
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
