import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Calendar as CalendarIcon, X } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

export const DateFilter = ({ value, onChange }) => {
  // Ajout de log pour déboguer
  console.log("DateFilter value:", value);

  // Conversion de la valeur en date si c'est une chaîne
  const dateValue = value
    ? typeof value === "string"
      ? new Date(value.split("-").reverse().join("-"))
      : value
    : undefined;

  return (
    <div className="w-full">
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" className="w-full justify-between h-10">
            <div className="flex items-center space-x-1 text-sm">
              {value
                ? format(dateValue, "dd/MM/yyyy")
                : "Sélectionner une date"}
            </div>
            <CalendarIcon className="h-4 w-4 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start" side="bottom">
          <Calendar
            mode="single"
            initialFocus
            selected={dateValue}
            onSelect={(date) => {
              const formattedDate = date ? format(date, "dd-MM-yyyy") : "";
              console.log("Selected date:", formattedDate);
              onChange(formattedDate);
            }}
            className="rounded-md border"
            locale={fr}
          />
          {value && (
            <Button
              variant="ghost"
              className="w-full h-6 text-sm"
              onClick={() => onChange("")}
            >
              <X className="mr-1 h-3 w-3" />
              Effacer
            </Button>
          )}
        </PopoverContent>
      </Popover>
    </div>
  );
};
