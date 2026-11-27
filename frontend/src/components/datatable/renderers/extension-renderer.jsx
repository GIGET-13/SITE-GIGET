import { Badge } from "@/components/ui/badge";
import { FileText } from "lucide-react";

export const ExtensionRenderer = ({ ext }) => {
    if (ext.toLowerCase() === 'pdf') {
        return (
            <Badge
                variant="outline"
                className="text-red-500 border-red-200 bg-white inline-flex items-center"
            >
                <FileText className="h-4 w-4 mr-1" />
                {ext.toUpperCase()}
            </Badge>
        );
    } else {
        return (
            <Badge
                variant="outline"
                className="text-green-500 border-green-200 bg-white inline-flex items-center"
            >
                <FileText className="h-4 w-4 mr-1" />
                {ext.toUpperCase()}
            </Badge>
        );
    }
};

