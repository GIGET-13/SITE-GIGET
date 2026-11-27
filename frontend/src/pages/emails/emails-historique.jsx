import React, { useState, useEffect, useMemo } from "react";
import axios from "axios";
// Supprimer ResizablePanelGroup, ResizableHandle, ResizablePanel
import { Separator } from "@/components/ui/separator";
import { EmailToolbar } from "./shared/EmailToolbar";
import { EmailList } from "./comp_e_historique/EmailList";
import { EmailDisplay } from "./comp_e_historique/EmailDisplay";
import { Toaster, toast } from "sonner";
import { isSameDay, parseISO } from "date-fns";
import { Loader2 } from "lucide-react";

const API_URL = "https://giget.fr/api/emails";

export const EmailsHistorique = () => {
  const [emails, setEmails] = useState([]);
  const [selectedEmail, setSelectedEmail] = useState(null);
  const [loading, setLoading] = useState(true); // Global loading for initial fetch
  const [loadingEmailDetail, setLoadingEmailDetail] = useState(false); // Specific loading for email content
  const [searchTerm, setSearchTerm] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [filterAdherent, setFilterAdherent] = useState("all");
  const [selectedDate, setSelectedDate] = useState(null);
  const [sortConfig] = useState({
    key: "createdAt",
    direction: "descending",
  });
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    const fetchEmails = async () => {
      setLoading(true);
      try {
        const response = await axios.get(API_URL);
        setEmails(response.data.emails || []);
      } catch (error) {
        console.error("Erreur lors de la récupération des emails:", error);
        toast.error("Erreur lors de la récupération des emails.");
        setEmails([]);
      } finally {
        setLoading(false);
      }
    };
    fetchEmails();
  }, []);

  const handleSelectEmail = async (emailId) => {
    if (selectedEmail && selectedEmail._id === emailId) {
      return;
    }
    setLoadingEmailDetail(true);
    setSelectedEmail(null); // Clear previous email while loading new one
    try {
      const response = await axios.get(`${API_URL}/${emailId}`);
      setSelectedEmail(response.data.email);
    } catch (error) {
      console.error(
        "Erreur lors de la récupération du détail de l'email:",
        error
      );
      toast.error("Erreur lors du chargement de l'email.");
      setSelectedEmail(null);
    } finally {
      setLoadingEmailDetail(false);
    }
  };

  const uniqueUsernames = useMemo(() => {
    const usernames = new Set(
      emails.map((email) => email.adherent_id?.username).filter(Boolean)
    );
    return Array.from(usernames).sort();
  }, [emails]);

  const emailTypes = useMemo(() => {
    const types = new Set(emails.map((email) => email.type).filter(Boolean));
    return ["all", ...Array.from(types).sort()];
  }, [emails]);

  const filteredAndSortedEmails = useMemo(() => {
    let filtered = [...emails];

    if (filterType !== "all") {
      filtered = filtered.filter((email) => email.type === filterType);
    }

    if (filterAdherent !== "all") {
      filtered = filtered.filter(
        (email) => email.adherent_id?.username === filterAdherent
      );
    }

    if (selectedDate) {
      filtered = filtered.filter(
        (email) =>
          email.createdAt && isSameDay(parseISO(email.createdAt), selectedDate)
      );
    }

    if (searchTerm) {
      const lowerSearchTerm = searchTerm.toLowerCase();
      filtered = filtered.filter(
        (email) =>
          email.subject?.toLowerCase().includes(lowerSearchTerm) ||
          email.from?.toLowerCase().includes(lowerSearchTerm) ||
          email.to?.toLowerCase().includes(lowerSearchTerm) ||
          (email.adherent_id?.username &&
            email.adherent_id.username
              .toLowerCase()
              .includes(lowerSearchTerm)) ||
          (email.type && email.type.toLowerCase().includes(lowerSearchTerm))
      );
    }

    if (sortConfig.key) {
      filtered.sort((a, b) => {
        let valA, valB;

        if (sortConfig.key === "adherent_id.username") {
          valA = a.adherent_id?.username || "";
          valB = b.adherent_id?.username || "";
        } else if (sortConfig.key === "createdAt") {
          valA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
          valB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        } else {
          valA = a[sortConfig.key];
          valB = b[sortConfig.key];
        }

        if (typeof valA === "string") valA = valA.toLowerCase();
        if (typeof valB === "string") valB = valB.toLowerCase();

        if (valA < valB) {
          return sortConfig.direction === "ascending" ? -1 : 1;
        }
        if (valA > valB) {
          return sortConfig.direction === "ascending" ? 1 : -1;
        }
        return 0;
      });
    }
    // Réinitialiser la page actuelle si les filtres changent et que la page actuelle devient invalide
    // Cela peut être géré dans des useEffect séparés pour chaque filtre si nécessaire pour plus de finesse
    // setCurrentPage(1); // Attention, cela peut causer des re-render en boucle si mal placé.
    // Il est préférable de le gérer dans les setters des filtres.

    return filtered;
  }, [
    emails,
    searchTerm,
    filterType,
    filterAdherent,
    selectedDate,
    sortConfig,
  ]);

  // Effet pour réinitialiser la page à 1 lorsque les filtres ou le tri changent
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, filterType, filterAdherent, selectedDate, sortConfig]);

  return (
    <div className="flex flex-col h-screen max-h-screen bg-gray-100">
      <Toaster richColors position="top-right" />
      <header className="p-4 bg-white border-b border-gray-200 shadow-sm shrink-0">
        <h1 className="text-xl font-bold text-gray-800">
          Historique des Emails
        </h1>
      </header>
      <div className="flex flex-grow overflow-hidden p-2 sm:p-4">
        <div className="flex flex-col md:flex-row w-full h-full gap-4">
          {/* Panneau de Gauche (Liste des emails) */}
          <div className="w-full md:w-2/5 lg:w-1/3 flex flex-col bg-white rounded-lg border border-gray-200 shadow-md h-[calc(100vh-8rem)] overflow-hidden">
            <EmailToolbar
              searchTerm={searchTerm}
              setSearchTerm={setSearchTerm}
              filterType={filterType}
              setFilterType={setFilterType}
              emailTypes={emailTypes}
              uniqueUsernames={uniqueUsernames}
              filterAdherent={filterAdherent}
              setFilterAdherent={setFilterAdherent}
              selectedDate={selectedDate}
              setSelectedDate={setSelectedDate}
            />
            <div className="flex-grow overflow-hidden relative">
              <EmailList
                emails={filteredAndSortedEmails}
                onSelectEmail={handleSelectEmail}
                selectedEmailId={selectedEmail?._id}
                loading={loading}
                searchTerm={searchTerm}
                currentPage={currentPage}
                setCurrentPage={setCurrentPage}
              />
            </div>
          </div>

          {/* Panneau de Droite (Détail de l'email) */}
          <div className="w-full md:w-3/5 lg:w-2/3 bg-white rounded-lg border border-gray-200 shadow-md h-[calc(100vh-8rem)] overflow-hidden">
            {loadingEmailDetail ? (
              <div className="h-full flex items-center justify-center p-6 text-gray-500">
                <Loader2 className="h-8 w-8 animate-spin mr-3" /> Chargement de
                l'email...
              </div>
            ) : (
              <EmailDisplay email={selectedEmail} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
