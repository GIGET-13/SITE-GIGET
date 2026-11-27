import React from "react";
import { Mail } from "lucide-react";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";

export const TemplateSelector = ({
  selectedTemplate,
  setSelectedTemplate,
  templates,
}) => {
  return (
    <div className="flex flex-col items-center gap-2">
      <Select
        value={selectedTemplate}
        onValueChange={setSelectedTemplate}
        className="w-[400px]"
      >
        <SelectTrigger>
          <Mail className="h-4 w-4 mr-2" />
          <SelectValue placeholder="Sélectionner un type de mail" />
        </SelectTrigger>
        <SelectContent>
          {templates.map((template) => (
            <SelectItem key={template._id} value={template._id}>
              {template.button}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
};
