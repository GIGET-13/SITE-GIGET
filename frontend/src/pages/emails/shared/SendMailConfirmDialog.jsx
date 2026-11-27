import React, { useRef, useEffect, useMemo, useState } from "react";
import { Send, FileText, File, PaperclipIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { RapportsPdfRenderer } from "@/components/datatable/renderers/rapports-pdf-renderer";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { useSendEmail } from "./hooks/useSendEmail";

export const SendMailConfirmDialog = ({
  toEmails,
  ccEmails,
  subject,
  content,
  selectedRapportsInfo,
  uploadedFiles = [],
  status = 7,
  emailType = "Rapports consultants",
  onSuccess,
}) => {
  const iframeRef = useRef(null);
  const [open, setOpen] = useState(false);
  const { sendEmail, loading } = useSendEmail();

  // Calcul de la taille totale incluant les éventuels fichiers téléversés
  // (variante readonly, Task 5)
  const totalSize = useMemo(() => {
    const rapportsSize = selectedRapportsInfo.reduce((total, attachment) => {
      return (
        total +
        Object.entries(attachment.extensions).reduce((sum, [, config]) => {
          if (!config.toSend) return sum;
          return sum + (config.size || 0);
        }, 0)
      );
    }, 0);

    const filesSize = uploadedFiles.reduce((total, file) => {
      return total + file.size;
    }, 0);

    return rapportsSize + filesSize;
  }, [selectedRapportsInfo, uploadedFiles]);

  const formatSize = (sizeKb) => {
    if (!sizeKb) return "0 KB";
    if (sizeKb < 1024) return `${sizeKb} KB`;
    return `${(sizeKb / 1024).toFixed(2)} MB`;
  };

  const renderEmailAddresses = (emails) => {
    return emails
      .filter((email) => email.value)
      .map((email, index) => (
        <Badge
          key={index}
          variant="outline"
          className="mr-1.5 mb-1.5 py-0.5 border-slate-300 bg-slate-50 text-slate-700 text-xs"
        >
          {email.value}
        </Badge>
      ));
  };

  const handleSendEmail = async () => {
    // Convertir les éventuels fichiers téléversés en base64 pour l'envoi
    // (variante readonly ; vide en editable)
    const processedFiles = await Promise.all(
      uploadedFiles.map(async (file) => {
        if (file.dataUrl) {
          return {
            filename: file.name,
            content: file.dataUrl.split(",")[1],
            encoding: "base64",
            contentType: file.type,
          };
        }
        return new Promise((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            const base64data = reader.result.split(",")[1];
            resolve({
              filename: file.name,
              content: base64data,
              encoding: "base64",
              contentType: file.type,
            });
          };
          reader.readAsDataURL(file.file);
        });
      }),
    );

    const emailData = {
      to: toEmails.filter((e) => e.value).map((e) => e.value),
      cc: ccEmails.filter((e) => e.value).map((e) => e.value),
      subject,
      content,
      status,
      type: emailType,
      adherent: selectedRapportsInfo[0]?.to,
      attachments: selectedRapportsInfo
        .map((rapport) => ({
          _id: rapport._id,
          extensions: Object.entries(rapport.extensions)
            .filter(([, config]) => config.toSend)
            .reduce(
              (acc, [ext, config]) => ({
                ...acc,
                [ext]: { toSend: config.toSend, size: config.size },
              }),
              {}
            ),
        }))
        .filter((att) => Object.keys(att.extensions).length > 0),
      ...(processedFiles.length > 0 ? { uploadedFiles: processedFiles } : {}),
    };

    try {
      await sendEmail(emailData);
      setOpen(false);
      if (onSuccess) {
        await onSuccess(); // Attendre que onSuccess (qui contient refetch) soit terminé
      }
    } catch (error) {
      console.error("Erreur lors de l'envoi:", error);
    }
  };

  useEffect(() => {
    const handleMessage = (event) => {
      if (event.data?.type === "iframeHeight" && iframeRef.current) {
        iframeRef.current.style.height = `${event.data.height}px`;
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          className="w-full bg-blue-600 hover:bg-blue-700 text-white gap-2"
          size="lg"
        >
          <Send className="h-5 w-5" />
          Envoyer l'email
        </Button>
      </DialogTrigger>
      <DialogContent className="!max-w-4xl max-h-[95vh] overflow-hidden">
        <DialogHeader>
          <DialogTitle className="text-xl">Confirmation d'envoi</DialogTitle>
          <DialogDescription>
            Vérifiez les détails de l'email avant l'envoi
          </DialogDescription>
        </DialogHeader>

        <ScrollArea
          className="flex-1 pr-4"
          style={{ height: "calc(95vh - 200px)" }}
        >
          <div className="space-y-6">
            <header className="pb-3">
              <h1 className="text-xl font-bold text-slate-800 break-words leading-tight">
                {subject || "Sans Sujet"}
              </h1>
            </header>

            <Separator className="bg-slate-200" />

            <section className="space-y-4">
              {/* Section À */}
              <div>
                <div className="flex items-center">
                  <div className="font-medium text-sm text-slate-600 w-8">
                    À:
                  </div>
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center">
                      {toEmails.some((e) => e.value) ? (
                        renderEmailAddresses(toEmails)
                      ) : (
                        <span className="text-sm text-gray-500">
                          Aucun destinataire sélectionné
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Section CC */}
              <div>
                <div className="flex items-center">
                  <div className="font-medium text-sm text-slate-600 w-8">
                    Cc:
                  </div>
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center">
                      {ccEmails.some((e) => e.value) ? (
                        ccEmails
                          .filter((email) => email.value)
                          .map((email, index) => (
                            <Badge
                              key={index}
                              className="bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100 mr-1.5 mb-1.5"
                            >
                              {email.value}
                            </Badge>
                          ))
                      ) : (
                        <span className="text-sm text-gray-500">
                          Aucun destinataire en copie
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <Separator className="bg-slate-200" />

            <section>
              <div className="font-medium text-sm text-slate-600 mb-3">
                Contenu du message
              </div>
              <div className="border border-slate-200 rounded-md bg-white shadow-sm">
                <iframe
                  ref={iframeRef}
                  srcDoc={`
                  <html>
                    <head>
                      <style>
                        body {
                        overflow: hidden;
                          margin: 0;
                          padding: 12px;
                          font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans", sans-serif;
                          font-size: 0.9rem;
                          line-height: 1.5;
                          color: #334155;
                        }
                        img { max-width: 100%; }
                        a { color: #3b82f6; text-decoration: none; }
                        a:hover { text-decoration: underline; }
                      </style>
                    </head>
                    <body>
                      ${content}
                      <script>
                        function postHeight() {
                          const height = document.body.scrollHeight;
                          parent.postMessage({ type: 'iframeHeight', height }, '*');
                        }
                        window.addEventListener('load', postHeight);
                        setTimeout(postHeight, 300); // Fallback si images ou fonts sont lentes
                      </script>
                    </body>
                  </html>
                `}
                  title="Contenu de l'email"
                  className="w-full"
                  style={{
                    width: "100%",
                    border: "none",
                    overflow: "hidden",
                  }}
                />
              </div>
            </section>

            <section className="mt-4 pt-3 border-t border-slate-200">
              <div className="flex items-center justify-between mb-2.5">
                <div className="font-medium text-sm text-slate-600">
                  Pièces jointes (
                  {selectedRapportsInfo.length + uploadedFiles.length})
                </div>
              </div>
              <div className="space-y-3">
                {uploadedFiles.length > 0 && selectedRapportsInfo.length > 0 && (
                  <h4 className="text-sm font-medium text-slate-700">
                    Rapports ({selectedRapportsInfo.length})
                  </h4>
                )}
                {selectedRapportsInfo.map((rapport) => (
                  <div
                    key={rapport._id}
                    className="p-3 border border-slate-200 rounded-md bg-slate-50/70"
                  >
                    <div className="flex items-center gap-3">
                      <FileText className="h-5 w-5 text-slate-500 flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm truncate">
                          {rapport.name}
                        </p>
                      </div>
                      <RapportsPdfRenderer id={rapport._id} />
                    </div>

                    <div className="mt-2 pt-2 border-t">
                      <p className="text-xs text-gray-500 font-medium mb-2">
                        Extensions disponibles :
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {Object.entries(rapport.extensions).map(
                          ([ext, config]) => (
                            <div
                              key={ext}
                              className={`flex items-center gap-2 bg-white rounded-lg p-2 border`}
                            >
                              <Badge
                                variant="secondary"
                                className={
                                  ext.toLowerCase() === "pdf"
                                    ? "bg-red-100 text-red-700"
                                    : "bg-green-100 text-green-700"
                                }
                              >
                                {ext.toUpperCase()} (
                                {formatSize(config.size || 0)})
                              </Badge>
                              {ext.toLowerCase() === "pdf" ? (
                                <Badge className="bg-blue-100 text-blue-700">
                                  Obligatoire
                                </Badge>
                              ) : (
                                <>
                                  <Switch
                                    checked={config.toSend}
                                    disabled={true}
                                  />
                                  <span
                                    className={`text-xs font-medium ${
                                      config.toSend
                                        ? "text-green-600"
                                        : "text-red-600"
                                    }`}
                                  >
                                    {config.toSend
                                      ? "Envoyer"
                                      : "Ne pas envoyer"}
                                  </span>
                                </>
                              )}
                            </div>
                          )
                        )}
                      </div>
                    </div>
                  </div>
                ))}

                {/* Fichiers téléversés (variante readonly / valides uniquement) */}
                {uploadedFiles.length > 0 && (
                  <>
                    <h4 className="text-sm font-medium text-slate-700">
                      Documents supplémentaires ({uploadedFiles.length})
                    </h4>
                    {uploadedFiles.map((file) => {
                      const getFileIcon = () => {
                        const extension = file.name
                          .split(".")
                          .pop()
                          .toLowerCase();
                        if (file.type.startsWith("image/")) {
                          return (
                            <img
                              src={file.dataUrl}
                              alt={file.name}
                              className="w-8 h-8 object-cover rounded"
                            />
                          );
                        }
                        switch (extension) {
                          case "pdf":
                            return <File className="h-5 w-5 text-red-500" />;
                          case "doc":
                          case "docx":
                            return <File className="h-5 w-5 text-blue-600" />;
                          case "xls":
                          case "xlsx":
                            return <File className="h-5 w-5 text-green-600" />;
                          default:
                            return (
                              <PaperclipIcon className="h-5 w-5 text-gray-500" />
                            );
                        }
                      };

                      return (
                        <div
                          key={file.id}
                          className="p-3 border border-slate-200 rounded-md bg-slate-50/70"
                        >
                          <div className="flex items-center gap-3">
                            {getFileIcon()}
                            <div className="flex-1 min-w-0">
                              <p className="font-medium text-sm truncate">
                                {file.name}
                              </p>
                              <p className="text-xs text-gray-500">
                                {formatSize(file.size)}
                              </p>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </>
                )}
              </div>
              <div className="flex justify-center mt-4 pt-4 border-t">
                <div
                  className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${
                    totalSize > 30 * 1024
                      ? "bg-red-100 text-red-700"
                      : "bg-green-100 text-green-700"
                  }`}
                >
                  {formatSize(totalSize)} / 30 MB
                </div>
              </div>
            </section>
          </div>
        </ScrollArea>

        <DialogFooter className="mt-6">
          <Button
            onClick={handleSendEmail}
            disabled={loading}
            className="bg-green-600 hover:bg-green-700 text-white gap-2"
          >
            <Send className="h-4 w-4" />
            {loading ? "Envoi en cours..." : "Confirmer l'envoi"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
