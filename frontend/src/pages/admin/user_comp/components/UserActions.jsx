import { Button } from "@/components/ui/button";
import { Edit3, Trash2 } from "lucide-react";

export const UserActions = ({ user, onEdit, onDelete }) => {
  return (
    <div className="flex space-x-2">
      <Button
        variant="ghost"
        size="sm"
        onClick={() => onEdit(user)}
        className="h-10 w-10 p-0 text-blue-600 hover:text-blue-700 hover:bg-blue-50"
        title="Modifier l'utilisateur"
      >
        <Edit3 className="!h-6 !w-6" />
      </Button>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => onDelete(user)}
        className="h-10 w-10 p-0 text-red-600 hover:text-red-700 hover:bg-red-50"
        title="Supprimer l'utilisateur"
      >
        <Trash2 className="!h-6 !w-6" />
      </Button>
    </div>
  );
};
