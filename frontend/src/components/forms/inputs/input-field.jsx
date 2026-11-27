import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function InputField({ id, label, icon: Icon, value, onChange, ...rest }) {
    return (
        <div className="space-y-1">
            <Label htmlFor={id} className="text-foreground">{label}</Label>
            <div className="relative">
                {Icon && (
                    <Icon className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                )}
                <Input
                    id={id}
                    value={value}
                    onChange={onChange}
                    className="pl-10 bg-background text-foreground transition-all duration-300"
                    {...rest}
                />
            </div>
        </div>
    );
}
