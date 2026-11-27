import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { X } from "lucide-react"

export const SearchTermFilter = ({ value, onChange, placeholder = "Rechercher un terme" }) => {
    return (
        <div className="relative w-full">
            <Input
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder={placeholder}
                className="pr-8 h-10 text-sm"
            />
            {value && (
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute top-1 right-1 h-8 w-8 p-1"
                    onClick={() => onChange('')}
                >
                    <X className="w-4 h-4 text-muted-foreground" />
                </Button>
            )}
        </div>
    )
}
