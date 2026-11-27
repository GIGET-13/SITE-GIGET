import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';

export default function RememberMe({ checked, onChange }) {
    return (
        <div className="flex items-center space-x-2">
            <Checkbox
                id="rememberMe"
                checked={checked}
                onCheckedChange={(val) => onChange(Boolean(val))}
                className="border-destructive text-destructive bg-background data-[state=checked]:bg-destructive data-[state=checked]:text-white transition-all duration-300"
            />
            <Label htmlFor="rememberMe" className="text-md text-foreground">
                Se souvenir de moi
            </Label>
        </div>
    );
}
