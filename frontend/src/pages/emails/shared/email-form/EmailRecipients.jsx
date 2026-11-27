import React from "react";
import { Input } from "@/components/ui/input";
import { X } from "lucide-react";

export const EmailRecipients = ({ type, emails, setEmails }) => {
  // Ajout d'un champ email
  const handleAdd = () => {
    setEmails([...emails, { id: Date.now(), value: "" }]);
  };

  // Modification d'un email
  const handleChange = (id, value) => {
    setEmails(
      emails.map((email) => (email.id === id ? { ...email, value } : email))
    );
  };

  // Suppression d'un champ email - supprime maintenant tous les emails, plus de cas spécial
  const handleRemove = (id) => {
    setEmails(
      emails.length > 1 ? emails.filter((email) => email.id !== id) : emails
    );
  };

  return (
    <div>
      <label className="font-medium">{type}</label>
      <div className="space-y-2 mt-1">
        {emails.map((email, idx) => (
          <div key={email.id} className="flex items-center gap-2">
            <div className="flex-1">
              <Input
                type="email"
                value={email.value}
                onChange={(e) => handleChange(email.id, e.target.value)}
                placeholder={`Adresse email ${type}${
                  emails.length > 1 ? ` #${idx + 1}` : ""
                }`}
                className="w-full"
                autoComplete="off"
              />
              {email.role && email.username && (
                <div className="text-xs text-gray-500 mt-1">
                  {email.role} - {email.username}
                </div>
              )}
            </div>
            {emails.length > 1 && (
              <button
                type="button"
                onClick={() => handleRemove(email.id)}
                className="text-red-500 hover:text-red-700"
                title="Supprimer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        ))}
        <button
          type="button"
          onClick={handleAdd}
          className="text-blue-600 hover:underline text-xs mt-1"
        >
          Ajouter un destinataire
        </button>
      </div>
    </div>
  );
};
