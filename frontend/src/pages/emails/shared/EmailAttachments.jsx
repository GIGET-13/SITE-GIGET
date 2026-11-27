import React, { useMemo } from "react";
import { Card } from "@/components/ui/card";
import { FileText, Info } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { RapportsPdfRenderer } from "@/components/datatable/renderers/rapports-pdf-renderer";

export const EmailAttachments = ({
  attachments,
  onExtensionToggle,
  onSizeExceeded,
}) => {
  const LIMIT_SIZE = 30 * 1024; // 30 MB en KB

  const totalSize = useMemo(() => {
    const size = attachments.reduce((total, attachment) => {
      return (
        total +
        Object.entries(attachment.extensions).reduce((sum, [, config]) => {
          if (!config.toSend) return sum;
          return sum + (config.size || 0);
        }, 0)
      );
    }, 0);

    // Notifier le parent si la taille est dépassée
    onSizeExceeded?.(size > LIMIT_SIZE);

    return size;
  }, [attachments, onSizeExceeded]);

  const formatSize = (sizeKb) => {
    if (!sizeKb) return "0 KB";
    if (sizeKb < 1024) return `${sizeKb} KB`;
    return `${(sizeKb / 1024).toFixed(2)} MB`;
  };

  return (
    <div className="space-y-3">
      {/* Message informatif stylisé */}
      <div className="flex items-start gap-3 p-4 bg-blue-50 border border-blue-200 rounded-lg">
        <Info className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-medium text-blue-900 mb-1">
            Gestion des pièces jointes
          </p>
          <p className="text-sm text-blue-700">
            Utilisez les commutateurs ci-dessous pour sélectionner les formats
            de fichier que vous souhaitez inclure dans l'email.
          </p>
        </div>
      </div>

      {attachments.map((attachment) => (
        <Card
          key={attachment._id}
          className="p-3 border border-slate-200 shadow-sm"
        >
          <div className="flex items-center gap-3">
            <FileText className="h-5 w-5 text-slate-500 flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="font-medium text-sm truncate">{attachment.name}</p>
            </div>
            <RapportsPdfRenderer id={attachment._id} />
          </div>

          {/* Extensions avec switches - espacement réduit */}
          {Object.keys(attachment.extensions).length > 0 && (
            <div className="-mt-5 p-3">
              <p className="text-xs text-gray-500 font-medium mb-2">
                Extensions disponibles :
              </p>
              <div className="flex flex-wrap gap-2">
                {Object.entries(attachment.extensions).map(([ext, config]) => (
                  <div
                    key={ext}
                    className="flex items-center gap-2 bg-white rounded-lg p-2 border"
                  >
                    <Badge
                      variant="secondary"
                      className={
                        ext.toLowerCase() === "pdf"
                          ? "bg-red-100 text-red-700"
                          : "bg-green-100 text-green-700"
                      }
                    >
                      {ext.toUpperCase()} ({formatSize(config.size || 0)})
                    </Badge>
                    {ext.toLowerCase() === "pdf" ? (
                      <Badge className="bg-blue-100 text-blue-700">
                        Obligatoire
                      </Badge>
                    ) : (
                      <>
                        <Switch
                          checked={config.toSend}
                          onCheckedChange={(checked) =>
                            onExtensionToggle(attachment._id, ext, checked)
                          }
                          className={`${
                            config.toSend
                              ? "data-[state=checked]:bg-green-500"
                              : "data-[state=unchecked]:bg-red-500"
                          }`}
                        />
                        <span
                          className={`text-xs font-medium ${
                            config.toSend ? "text-green-600" : "text-red-600"
                          } ${!config.toSend ? "opacity-50" : ""}`}
                        >
                          {config.toSend ? "Envoyer" : "Ne pas envoyer"}
                        </span>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      ))}

      <div className="text-center py-3 border-t">
        <span
          className={`font-medium ${
            totalSize > 30 * 1024 ? "text-red-600" : "text-green-600"
          }`}
        >
          {formatSize(totalSize)} / 30 MB
        </span>
      </div>
    </div>
  );
};
