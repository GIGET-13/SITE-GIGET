import React, { useState } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { format, formatDistanceToNow } from "date-fns";
import { fr } from "date-fns/locale";
import { HighlightText } from "../shared/HighlightText";
import { EmailPagination } from "./EmailPagination";
import { Loader2, Mailbox, ChevronDown, ChevronUp } from "lucide-react";

const ITEMS_PER_PAGE = 15;

// Composant amélioré pour les badges des participants (À, Cc)
const ParticipantBadges = ({ label, text, searchTerm }) => {
  const [expanded, setExpanded] = useState(false);
  if (!text) return null;
  const participants = text.split(/[,;]\s*/).filter((p) => p.trim() !== "");

  const displayCount = expanded ? participants.length : 2;

  return (
    <div className="flex items-center mt-2">
      <span className="text-xs font-medium text-slate-500 mr-1.5">
        {label}:
      </span>
      <div className="flex flex-wrap gap-1 flex-1">
        {participants.slice(0, displayCount).map((participant, index) => (
          <Badge
            key={index}
            variant="secondary"
            className="text-xs font-normal py-0.5 px-1.5 bg-slate-200 text-slate-700 max-w-[180px] truncate"
          >
            <span className="truncate">
              <HighlightText text={participant.trim()} highlight={searchTerm} />
            </span>
          </Badge>
        ))}
        {!expanded && participants.length > 2 && (
          <Badge
            variant="secondary"
            className="text-xs font-normal py-0.5 px-1.5 bg-slate-200 text-slate-700 cursor-pointer hover:bg-slate-300"
            onClick={(e) => {
              e.stopPropagation();
              setExpanded(true);
            }}
          >
            <ChevronDown className="h-3 w-3 mr-0.5" />
            <HighlightText
              text={`+ ${participants.length - 2}`}
              highlight={searchTerm}
            />
          </Badge>
        )}
        {expanded && participants.length > 2 && (
          <Badge
            variant="secondary"
            className="text-xs font-normal py-0.5 px-1.5 bg-slate-200 text-slate-700 cursor-pointer hover:bg-slate-300"
            onClick={(e) => {
              e.stopPropagation();
              setExpanded(false);
            }}
          >
            <ChevronUp className="h-3 w-3 mr-0.5" /> Réduire
          </Badge>
        )}
      </div>
    </div>
  );
};

export const EmailList = ({
  emails,
  onSelectEmail,
  selectedEmailId,
  loading,
  searchTerm,
  currentPage,
  setCurrentPage,
}) => {
  const totalPages = Math.ceil(emails.length / ITEMS_PER_PAGE);
  const paginatedEmails = emails.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  if (loading) {
    return (
      <div className="flex-grow flex items-center justify-center p-4 text-slate-500">
        <Loader2 className="h-6 w-6 animate-spin mr-2" />
        Chargement des emails...
      </div>
    );
  }

  if (!emails.length && !loading) {
    return (
      <div className="flex-grow flex flex-col items-center justify-center p-6 text-slate-500">
        <Mailbox className="h-12 w-12 mb-3 text-slate-400" />
        <p className="font-medium">Aucun email trouvé.</p>
        <p className="text-sm text-slate-400">Essayez d'ajuster vos filtres.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-white overflow-hidden">
      <ScrollArea
        className="flex-grow overflow-auto"
        style={{ height: "calc(100% - 52px)" }}
        type="always" // Toujours afficher la scrollbar
      >
        <div className="p-2.5 space-y-2">
          {paginatedEmails.map((email) => (
            <button
              key={email._id}
              className={cn(
                "w-full text-left p-3 rounded-lg border border-slate-200 hover:border-blue-400 hover:bg-blue-50/30 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:border-blue-500 shadow-sm hover:shadow-md",
                selectedEmailId === email._id &&
                  "bg-blue-50 border-blue-500 ring-1 ring-blue-500"
              )}
              onClick={() => onSelectEmail(email._id)}
            >
              {/* Deuxième ligne: Sujet */}
              <div className="font-medium text-sm text-slate-800 mb-1.5">
                <div
                  className="truncate max-w-[18vw]"
                  title={email.subject || "Sans Sujet"}
                >
                  <HighlightText
                    text={email.subject || "Sans Sujet"}
                    highlight={searchTerm}
                  />
                </div>
              </div>

              {/* Troisième ligne: À et Cc */}
              <ParticipantBadges
                label="À"
                text={email.to}
                searchTerm={searchTerm}
              />

              {email.cc && (
                <ParticipantBadges
                  label="Cc"
                  text={email.cc}
                  searchTerm={searchTerm}
                />
              )}

              {/* Déplacer la date ici, après le CC */}
              <div className="text-xs text-slate-500 mt-2 flex items-center">
                <span>
                  Envoyé le:{" "}
                  {email.createdAt &&
                    format(new Date(email.createdAt), "dd/MM/yyyy", {
                      locale: fr,
                    })}
                </span>
                <span className="mx-1.5 text-slate-400">•</span>
                <span className="font-medium text-slate-600">
                  {email.createdAt &&
                    formatDistanceToNow(new Date(email.createdAt), {
                      addSuffix: true,
                      locale: fr,
                    })}
                </span>
              </div>

              <div className="flex justify-between items-center mt-2 mr-">
                <Badge
                  variant="outline"
                  className="text-xs py-0.5 px-1.5 border-slate-300 text-slate-600 bg-slate-50"
                >
                  <HighlightText
                    text={email.type || "N/A"}
                    highlight={searchTerm}
                  />
                </Badge>
              </div>
            </button>
          ))}
        </div>
      </ScrollArea>
      <div className="flex-shrink-0">
        <EmailPagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={setCurrentPage}
        />
      </div>
    </div>
  );
};
