import React, { useEffect, useRef } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { FileText, Eye, Inbox, EyeOff } from "lucide-react";
import { RapportsPdfRenderer } from "@/components/datatable/renderers/rapports-pdf-renderer";
import { format, formatDistanceToNow } from "date-fns";
import { fr } from "date-fns/locale";
import { Button } from "@/components/ui/button";
import * as Tooltip from "@radix-ui/react-tooltip";

export const EmailDisplay = ({ email }) => {
  const iframeRef = useRef(null);

  useEffect(() => {
    // Fonction pour ajuster la hauteur de l'iframe au contenu
    const resizeIframe = () => {
      const iframe = iframeRef.current;
      if (iframe && iframe.contentWindow) {
        iframe.style.height =
          iframe.contentWindow.document.body.scrollHeight + "px";
      }
    };

    // Déclencher après le chargement de l'iframe
    const iframe = iframeRef.current;
    if (iframe) {
      iframe.onload = resizeIframe;
    }

    return () => {
      if (iframe) {
        iframe.onload = null;
      }
    };
  }, [email]);

  if (!email) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8 text-slate-400 bg-slate-50/50">
        <Inbox className="w-20 h-20 mb-5 text-slate-300" />
        <p className="text-lg font-medium text-slate-500">
          Sélectionnez un email pour afficher son contenu.
        </p>
        <p className="text-sm text-slate-400 mt-1">
          Les détails de l'email s'afficheront ici.
        </p>
      </div>
    );
  }

  const emailBodyContent =
    email.body ||
    "<p style='color:#666; font-style:italic;'>Aucun contenu de message.</p>";

  // Fonction pour diviser les adresses en badges
  const renderEmailAddresses = (addresses) => {
    if (!addresses) return null;
    const addressArray = addresses.split(/[,;]\s*/).filter((a) => a.trim());

    return addressArray.map((address, index) => (
      <Badge
        key={index}
        variant="outline"
        className="mr-1.5 mb-1.5 py-0.5 border-slate-300 bg-slate-50 text-slate-700 text-xs"
      >
        {address.trim()}
      </Badge>
    ));
  };

  return (
    <ScrollArea className="h-full bg-white">
      <div className="p-4 md:p-5 space-y-4">
        <header className="pb-3">
          <h1 className="text-xl sm:text-2xl font-bold text-slate-800 break-words leading-tight">
            {email.subject || "Sans Sujet"}
          </h1>
          <div className="text-xs text-slate-500 mt-2 flex flex-wrap items-center">
            <span>
              Envoyé le:{" "}
              {email.createdAt &&
                format(
                  new Date(email.createdAt),
                  "eeee dd MMMM yyyy 'à' HH:mm",
                  {
                    locale: fr,
                  }
                )}
            </span>
            <span className="mx-2 text-slate-400">•</span>
            <span className="font-medium text-slate-600">
              {email.createdAt &&
                formatDistanceToNow(new Date(email.createdAt), {
                  addSuffix: true,
                  locale: fr,
                })}
            </span>
          </div>
        </header>

        <Separator className="bg-slate-200" />

        {/* Réorganiser À et CC côte à côte */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <div className="font-medium text-sm text-slate-600">À:</div>
            <div className="flex flex-wrap">
              {renderEmailAddresses(email.to)}
            </div>
          </div>

          {email.cc ? (
            <div className="space-y-1">
              <div className="font-medium text-sm text-slate-600">Cc:</div>
              <div className="flex flex-wrap">
                {renderEmailAddresses(email.cc)}
              </div>
            </div>
          ) : (
            <div className="space-y-1">
              <div className="font-medium text-sm text-slate-600">Type:</div>
              <Badge
                variant="secondary"
                className="font-medium text-xs bg-gradient-to-r from-slate-100 to-slate-200 text-slate-700 border border-slate-200 shadow-sm"
              >
                {email.type || "N/A"}
              </Badge>
            </div>
          )}

          {email.cc && (
            <div className="sm:col-span-2 space-y-1">
              <div className="font-medium text-sm text-slate-600">Type:</div>
              <Badge
                variant="secondary"
                className="font-medium text-xs bg-gradient-to-r from-slate-100 to-slate-200 text-slate-700 border border-slate-200 shadow-sm"
              >
                {email.type || "N/A"}
              </Badge>
            </div>
          )}
        </section>

        <Separator className="bg-slate-200" />

        <section className="mt-3">
          <div className="font-medium text-sm text-slate-600 mb-3">
            Contenu du message
          </div>
          <div className="border border-slate-200 rounded-md bg-white shadow-sm hover:shadow-md transition-shadow p-0.5">
            <iframe
              ref={iframeRef}
              srcDoc={`<style>
                body { 
                  margin: 0; 
                  padding: 12px; 
                  font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans", sans-serif;
                  font-size: 0.9rem; 
                  line-height: 1.5; 
                  color: #334155;
                  background-color: #fff;
                } 
                img { 
                  max-width: 100%; 
                  height: auto; 
                  border-radius: 0.375rem;
                  border: 1px solid #e2e8f0;
                } 
                a { 
                  color: #3b82f6; 
                  text-decoration: none;
                  font-weight: 500;
                }
                a:hover {
                  text-decoration: underline;
                }
                blockquote { 
                  border-left: 3px solid #94a3b8; 
                  padding: 0.5rem 0 0.5rem 1rem;
                  margin: 1rem 0;
                  background-color: #f8fafc;
                  border-radius: 0.25rem;
                  color: #475569; 
                } 
                pre { 
                  background-color: #f1f5f9; 
                  padding: 0.75rem; 
                  border-radius: 0.375rem; 
                  overflow-x: auto;
                  border: 1px solid #e2e8f0;
                } 
                table { 
                  border-collapse: collapse; 
                  width: 100%;
                  margin: 1rem 0;
                } 
                th, td { 
                  border: 1px solid #e2e8f0; 
                  padding: 0.625rem; 
                  text-align: left;
                }
                th {
                  background-color: #f8fafc;
                  font-weight: 600;
                }
                tr:nth-child(even) {
                  background-color: #f8fafc;
                }
              </style>${emailBodyContent}`}
              title="Contenu de l'email"
              className="w-full rounded-md bg-white"
              sandbox="allow-same-origin allow-scripts"
              scrolling="no"
              style={{ overflow: "hidden" }}
            />
          </div>
        </section>

        {email.attachments && email.attachments.length > 0 && (
          <section className="mt-4 pt-3 border-t border-slate-200">
            <div className="font-medium text-sm text-slate-600 mb-2.5">
              Pièces jointes ({email.attachments.length})
            </div>
            <ul className="space-y-2">
              {email.attachments.map((attachment) => (
                <li
                  key={
                    attachment._id || Math.random().toString(36).substring(7)
                  }
                  className="p-2.5 border border-slate-200 rounded-md bg-slate-50/70 hover:bg-slate-100/60 flex items-center justify-between text-sm transition-colors shadow-sm hover:shadow-md hover:border-blue-300"
                >
                  <div className="flex-1 min-w-0 pr-2">
                    <p
                      className="font-medium text-blue-600 hover:text-blue-700 truncate"
                      title={attachment.filename}
                    >
                      <FileText className="w-3.5 h-3.5 inline mr-1.5 text-slate-500" />
                      {attachment.filename}
                    </p>
                    <p className="text-xs text-slate-500 ml-5">
                      {attachment.contentType}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {attachment.contentType === "application/pdf" ? (
                      <div className="flex items-center gap-2">
                        <RapportsPdfRenderer id={attachment._id} />
                      </div>
                    ) : (
                      <Tooltip.Provider>
                        <Tooltip.Root>
                          <Tooltip.Trigger asChild>
                            <div className="p-2 text-red-500">
                              <EyeOff className="h-5 w-5" />
                            </div>
                          </Tooltip.Trigger>
                          <Tooltip.Portal>
                            <Tooltip.Content
                              className="p-2 bg-slate-800 text-white text-xs rounded shadow-lg"
                              sideOffset={5}
                            >
                              Non disponible pour les Excel/autres formats
                              <Tooltip.Arrow className="fill-slate-800" />
                            </Tooltip.Content>
                          </Tooltip.Portal>
                        </Tooltip.Root>
                      </Tooltip.Provider>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </ScrollArea>
  );
};
