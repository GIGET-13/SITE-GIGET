import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  Inbox,
  BookUser,
  AlertCircle,
  Mail,
  TriangleAlert,
  XCircle,
  Mailbox,
  CheckCircle2,
  PaperclipIcon,
} from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { EmailEditor } from "./EmailEditor";
import { useEmailTemplate } from "./hooks/useEmailTemplate";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useEmails } from "./hooks/useEmails";
import { TemplateSelector } from "./email-header/TemplateSelector";
import { EmailRecipients } from "./email-form/EmailRecipients";
import { SendMailConfirmDialog } from "./SendMailConfirmDialog";
import { EmailAttachments } from "./EmailAttachments";
import { FileUploadInput, FilePreview } from "./FileUploadInput";
import { Input } from "@/components/ui/input";
import GIGET_LOGO_FOR_EMAIL from "../../../img/GIGET_LOGO_FOR_EMAIL.png";
import { Dialog, DialogTrigger, DialogContent } from "@/components/ui/dialog";
import { EmailSelector } from "./EmailSelector";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export const EmailPreview = ({
  selectedItems,
  rapports,
  onRefetch,
  variant = "editable",
}) => {
  // Variante shared : "editable" (défaut, pré-remplissage À, tableaux d'erreurs,
  // envoi) ; "readonly" (pré-remplissage CC, documents supplémentaires via
  // FileUploadInput, envoi avec status=1 / type "Rapports adhérents").
  const isReadonly = variant === "readonly";
  console.log("EmailPreview rendered with selectedItems:", selectedItems);
  const { templates, selectedTemplate, setSelectedTemplate } =
    useEmailTemplate(variant);
  const { getEmailsByUsername, emailsByRole } = useEmails();
  const [toEmails, setToEmails] = useState([{ id: 1, value: "" }]);
  const [ccEmails, setCcEmails] = useState([{ id: 1, value: "" }]);
  const [subject, setSubject] = useState("");
  const [content, setContent] = useState("");
  const [selectedRapportsInfo, setSelectedRapportsInfo] = useState([]);
  const [isSizeExceeded, setIsSizeExceeded] = useState(false);
  const [selectedSigner, setSelectedSigner] = useState("sophia"); // signature unique
  // Documents supplémentaires (variante readonly)
  const [uploadedFiles, setUploadedFiles] = useState([]);

  // État pour gérer le statut après envoi
  const [emailSentStatus, setEmailSentStatus] = useState(false);

  // Référence pour l'effet CC de la variante readonly (comportement valides)
  const prevSelectedItemsRef = useRef([]);

  // Signature unique de l'email (Sophia BOURA)
  const signers = [
    {
      id: "sophia",
      name: "Sophia BOURA",
      position: "Assistante Technique",
    },
  ];

  useEffect(() => {
    if (selectedItems.length > 0) {
      const rapportsInfo = selectedItems.map((id) => {
        const rapport = rapports.find((r) => r._id === id);
        const extensionsObj = {};
        if (rapport?.extensions) {
          rapport.extensions.forEach((ext) => {
            extensionsObj[ext] = {
              toSend: true,
              size:
                ext.toLowerCase() === "pdf"
                  ? rapport.pdfSize
                  : rapport.excelSize,
            };
          });
        }
        return {
          _id: rapport._id,
          name: rapport.name,
          from: rapport.from,
          to: rapport.to,
          residency: rapport.residency,
          extensions: extensionsObj,
        };
      });
      setSelectedRapportsInfo(rapportsInfo);
    } else {
      setSelectedRapportsInfo([]);
    }
  }, [selectedItems, rapports]);

  const handleExtensionToggle = (rapportId, extension, toSend) => {
    setSelectedRapportsInfo((prev) =>
      prev.map((rapport) =>
        rapport._id === rapportId
          ? {
              ...rapport,
              extensions: {
                ...rapport.extensions,
                [extension]: {
                  ...rapport.extensions[extension],
                  toSend,
                },
              },
            }
          : rapport,
      ),
    );
  };

  // Documents supplémentaires (variante readonly)
  const handleFileUpload = (files) => {
    setUploadedFiles((prev) => [...prev, ...files]);
  };

  const handleFileDelete = (fileId) => {
    setUploadedFiles((prev) => prev.filter((file) => file.id !== fileId));
  };

  // Taille totale incluant les fichiers téléversés (variante readonly uniquement ;
  // en editable, EmailAttachments pilote isSizeExceeded via onSizeExceeded)
  const calculateTotalSize = useCallback(() => {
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

  useEffect(() => {
    if (!isReadonly) return;
    setIsSizeExceeded(calculateTotalSize() > 30 * 1024); // 30 MB en KB
  }, [uploadedFiles, selectedRapportsInfo, calculateTotalSize, isReadonly]);

  const formatDate = (date = new Date()) => {
    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const year = date.getFullYear();
    return `${day}/${month}/${year}`;
  };

  const formatErrorsTable = (rapport) => {
    const errorsList =
      rapport.errors && rapport.errors.length > 0
        ? rapport.errors
            .map(
              (error) =>
                `<tr><td style="padding: 5px; text-align: left; border: 1px solid #ddd; word-break: break-word;"> ${error}</td></tr>`,
            )
            .join("")
        : '<tr><td style="padding: 5px; text-align: left; border: 1px solid #ddd;">Aucune erreur trouvée.</td></tr>';

    return `
      <table style="margin: 20px auto 40px auto; width: 90%; border-collapse: collapse; border: 1px solid #A25353; max-width: 600px;">
          <thead>
              <tr>
                  <th style="text-align: left; padding: 10px; background-color: #A25353; color: white; border: 1px solid #A25353;">${rapport.name} :</th>
              </tr>
          </thead>
          <tbody>
              ${errorsList}
          </tbody>
      </table>
    `;
  };

  const replaceTokens = (text, rapport) => {
    if (!text) return "";

    // Remplacer les tokens simples
    let replacedText = text
      .replace(/{adhérent}/g, rapport.to || "")
      .replace(/{résidence}/g, rapport.residency || "")
      .replace(/{date}/g, formatDate());

    // Remplacer les erreurs par une table formatée - on cherche un pattern comme {errors} ou {erreurs}
    if (/{errors?}|{erreurs?}/i.test(replacedText)) {
      replacedText = replacedText.replace(
        /{errors?}|{erreurs?}/gi,
        formatErrorsTable(rapport),
      );
    }

    return replacedText;
  };

  const generateSignature = async (signer) => {
    const signerInfo = signers.find((s) => s.id === signer) || signers[0];
    const signatureData = {
      dematerialized:
        "Par respect pour l'environnement, nous vous informons que tous nos envois se feront désormais que par voie dématérialisée.",
      greetings: "Nous vous en souhaitons bonne réception.",
      greetings2: "Bien cordialement,",
      name: signerInfo.name,
      position: signerInfo.position,
      addressLine1: "Le Saint Georges",
      addressLine2: "97, avenue de la Corse",
      addressLine3: "13007 Marseille",
      phone: "Tél : 04 91 52 06 80 | 07 44 83 37 85",
      website: {
        url: "https://www.giget.fr/",
        text: "www.giget.fr",
      },
      email: {
        url: "mailto:contact@giget.fr",
        text: "contact@giget.fr",
      },
    };

    let logoBase64 = "";
    try {
      logoBase64 = await fetch(GIGET_LOGO_FOR_EMAIL)
        .then((res) => res.blob())
        .then((blob) => {
          return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = (error) => reject(error);
            reader.readAsDataURL(blob);
          });
        });
    } catch (error) {
      console.error("Erreur lors du chargement du logo:", error);
    }

    return `
      <div style="background: white; border-radius: 8px; margin-top: 10px;">
        <div style="font-family: 'Baskerville Old Face', serif; color: #943634; font-weight: 500; font-size: 1.1em;">
          <div style="background: gray; color: white; padding: 20px 5px; border-radius: 5px; margin-bottom: 5px; font-weight: 400; display: block;">
            ${signatureData.dematerialized}
          </div>
          <div style="margin-top: 20px; color: black; display: block;">
            ${signatureData.greetings}
          </div>
          <div style="margin-bottom: 20px; color: black; display: block;">
            ${signatureData.greetings2}
          </div>
          <div style="display: block;">${signatureData.name}</div>
          <div style="display: block;">${signatureData.position}</div>
          <div style="margin: 10px 0; display: block;">
            ${
              logoBase64
                ? `<img src="${logoBase64}" alt="Logo" style="width: 150px;" />`
                : '<img src="votre-logo.png" alt="Logo" style="width: 150px;" />'
            }
          </div>
          <div style="display: block;">${signatureData.addressLine1}</div>
          <div style="display: block;">${signatureData.addressLine2}</div>
          <div style="display: block;">${signatureData.addressLine3}</div>
          <div style="display: block;">${signatureData.phone}</div>
          <div style="display: block;">
            <a href="${
              signatureData.website.url
            }" target="_blank" rel="noopener noreferrer" style="color: #1F86FF;">
              ${signatureData.website.text}
            </a>
          </div>
          <div style="display: block;">
            <a href="${signatureData.email.url}" style="color: #1F86FF;">
              ${signatureData.email.text}
            </a>
          </div>
        </div>
      </div>
    `;
  };

  useEffect(() => {
    const updateContent = async () => {
      if (
        selectedTemplate &&
        templates.length > 0 &&
        selectedItems.length > 0 &&
        selectedSigner
      ) {
        const template = templates.find((t) => t._id === selectedTemplate);
        if (template) {
          const isPlural = selectedItems.length > 1;
          const firstRapport = rapports.find((r) => r._id === selectedItems[0]);

          const titleTemplate = isPlural
            ? template.title_plural
            : template.title_singular;
          const newTitle = firstRapport
            ? replaceTokens(titleTemplate, firstRapport)
            : titleTemplate;
          setSubject(newTitle);

          const newContent = isPlural
            ? template.content_plural
            : template.content_singular;

          // Format de toutes les erreurs de tous les rapports sélectionnés
          const allErrorsTables = selectedItems
            .map((id) => {
              const rapport = rapports.find((r) => r._id === id);
              if (!rapport) return "";
              return formatErrorsTable(rapport);
            })
            .join("");

          // Premièrement, remplacer {LISTE DES NOMS DE RAPPORTS EN PIECE JOINTE}
          // (variante readonly = formatage avec <br> encadrants)
          const reportNames = selectedItems
            .map((id) => {
              const rapport = rapports.find((r) => r._id === id);
              return rapport ? `- ${rapport.name}` : "";
            })
            .filter(Boolean)
            .join("<br>");
          let contentWithReports = newContent.replace(
            "{LISTE DES NOMS DE RAPPORTS EN PIECE JOINTE}",
            variant === "readonly" && reportNames
              ? `<br>${reportNames}<br>`
              : reportNames,
          );

          // Ensuite, remplacer les tokens simples comme {date} et {rapportName}
          contentWithReports = firstRapport
            ? contentWithReports
                .replace(/{adhérent}/g, firstRapport.to || "")
                .replace(/{résidence}/g, firstRapport.residency || "")
                .replace(/{date}/g, formatDate())
                .replace(/{rapportName}/g, firstRapport.name || "")
            : contentWithReports;

          // Remplacer {allErrors} par tous les tableaux d'erreurs
          if (/{allErrors?}|{allErreurs?}/i.test(contentWithReports)) {
            contentWithReports = contentWithReports.replace(
              /{allErrors?}|{allErreurs?}/gi,
              allErrorsTables,
            );
          }
          // Remplacer {errors} ou {erreurs} par le tableau d'erreur du rapport actuel
          else if (/{errors?}|{erreurs?}/i.test(contentWithReports)) {
            if (selectedItems.length > 1) {
              // Si plusieurs rapports sélectionnés, remplacer par tous les tableaux
              contentWithReports = contentWithReports.replace(
                /{errors?}|{erreurs?}/gi,
                allErrorsTables,
              );
            } else if (firstRapport) {
              // Si un seul rapport, remplacer par son propre tableau
              contentWithReports = contentWithReports.replace(
                /{errors?}|{erreurs?}/gi,
                formatErrorsTable(firstRapport),
              );
            }
          }
          // Si aucune balise d'erreurs trouvée, ne pas ajouter les tableaux automatiquement

          const signature = await generateSignature(selectedSigner);
          const contentWithSignature = contentWithReports + signature;

          if (typeof setContent === "function") {
            setContent(contentWithSignature);
          }
        }
      }
    };

    updateContent();
  }, [
    selectedTemplate,
    selectedItems,
    templates,
    rapports,
    selectedSigner,
    variant,
  ]);

  // Modification de l'effet qui gère les emails par défaut - Ne plus forcer l'ajout des emails
  // (variante editable uniquement ; la variante readonly pré-remplit CC, voir effet ci-dessous)
  useEffect(() => {
    if (variant === "readonly") return;
    // Ne suggérer des emails que si c'est la première sélection (toEmails est vide)
    if (
      selectedItems.length > 0 &&
      toEmails.length === 1 &&
      !toEmails[0].value
    ) {
      const uniqueConsultants = [
        ...new Set(
          selectedItems
            .map((id) => rapports.find((r) => r._id === id))
            .filter(Boolean)
            .map((rapport) => rapport.from),
        ),
      ];

      const consultantEmails = uniqueConsultants.flatMap((consultant) =>
        getEmailsByUsername(consultant),
      );

      if (consultantEmails.length > 0) {
        const newToEmails = consultantEmails.map((email, index) => ({
          id: Date.now() + index,
          value: email,
        }));

        setToEmails(newToEmails);
      }
    } else if (selectedItems.length === 0) {
      // Reset quand aucun rapport sélectionné
      setToEmails([{ id: 1, value: "" }]);
    }
    // La dépendance toEmails est délibérément omise pour éviter la boucle
  }, [selectedItems, rapports, getEmailsByUsername, variant]);

  // Variante readonly : pré-remplissage des CC depuis les consultants
  // (inactif en variante editable)
  useEffect(() => {
    if (variant !== "readonly") return;
    const previousSelection = prevSelectedItemsRef.current;
    const currentSelection = selectedItems;
    const hasSelectionChanged =
      previousSelection.length !== currentSelection.length ||
      previousSelection.some((id) => !currentSelection.includes(id));
    prevSelectedItemsRef.current = [...currentSelection];
    if (hasSelectionChanged && currentSelection.length > 0) {
      const uniqueConsultants = [
        ...new Set(
          currentSelection
            .map((id) => rapports.find((r) => r._id === id))
            .filter(Boolean)
            .map((rapport) => rapport.from),
        ),
      ];
      const consultantEmails = uniqueConsultants.flatMap((consultant) =>
        getEmailsByUsername(consultant),
      );
      const emailObjects = consultantEmails.map((email, index) => ({
        id: Date.now() + index,
        value: email,
      }));
      setCcEmails(
        emailObjects.length > 0
          ? emailObjects
          : [{ id: Date.now(), value: "" }],
      );
    }
  }, [selectedItems, rapports, getEmailsByUsername, variant]);

  // Gestionnaire simple pour les changements d'emails
  const handleEmailsChange = (newEmails, type) => {
    if (type === "to") {
      setToEmails(newEmails);
    } else {
      setCcEmails(newEmails);
    }
  };

  const validateEmail = (email) => {
    return /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(email);
  };

  const getValidationErrors = () => {
    const errors = [];

    // Vérification des emails dupliqués entre À et CC
    const toEmailValues = toEmails
      .filter((email) => email.value.trim())
      .map((e) => e.value.trim());
    const ccEmailValues = ccEmails
      .filter((email) => email.value.trim())
      .map((e) => e.value.trim());
    const duplicateEmails = toEmailValues.filter((email) =>
      ccEmailValues.includes(email),
    );

    if (duplicateEmails.length > 0) {
      errors.push({
        type: "duplicate_emails",
        message: "Un email ne peut pas être à la fois dans À et CC",
        icon: Mail,
        details: { duplicates: duplicateEmails },
      });
    }

    // Vérification des emails invalides
    const invalidEmails = {
      to: toEmails.filter(
        (email) => email.value.trim() && !validateEmail(email.value),
      ),
      cc: ccEmails.filter(
        (email) => email.value.trim() && !validateEmail(email.value),
      ),
    };

    // Vérification des destinataires
    if (
      !toEmails.some(
        (email) => email.value.trim() && validateEmail(email.value),
      )
    ) {
      errors.push({
        type: "required",
        message: "Au moins un destinataire principal est requis",
        icon: Mail,
      });
    }

    // Emails invalides
    if (invalidEmails.to.length > 0 || invalidEmails.cc.length > 0) {
      errors.push({
        type: "invalid_emails",
        message: "Certaines adresses email sont invalides",
        icon: TriangleAlert,
        details: {
          to: invalidEmails.to.map((e) => e.value),
          cc: invalidEmails.cc.map((e) => e.value),
        },
      });
    }

    // Autres validations
    if (!subject.trim()) {
      errors.push({
        type: "subject",
        message: "Le sujet est requis",
        icon: AlertCircle,
      });
    }

    if (!content.trim()) {
      errors.push({
        type: "content",
        message: "Le contenu du message est requis",
        icon: AlertCircle,
      });
    }

    if (isSizeExceeded) {
      errors.push({
        type: "size",
        message: "La taille totale des pièces jointes dépasse 30 MB",
        icon: XCircle,
      });
    }

    return errors;
  };

  const errors = getValidationErrors();

  // Reset de l'état après envoi réussi
  const handleEmailSuccess = () => {
    setEmailSentStatus(true);
    setSelectedTemplate(null);
    setSelectedSigner("sophia");
    setToEmails([{ id: 1, value: "" }]);
    setCcEmails([{ id: 1, value: "" }]);
    setSubject("");
    setContent("");
    setSelectedRapportsInfo([]);
    setUploadedFiles([]);
    if (onRefetch) {
      onRefetch(); // Refresh la liste des rapports
    }
  };

  // Si email envoyé, afficher un message stylisé
  if (emailSentStatus) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8 bg-white">
        <div className="text-center space-y-4">
          <div className="flex items-center justify-center space-x-2 text-green-500">
            <CheckCircle2 className="w-12 h-12" />
            <Mailbox className="w-12 h-12" />
          </div>
          <h2 className="text-2xl font-semibold text-green-700">
            Email envoyé avec succès !
          </h2>
          <p className="text-slate-600 max-w-sm">
            Votre email a été envoyé correctement. Vous pouvez maintenant
            sélectionner d'autres rapports pour un nouvel envoi.
          </p>
          <Button
            variant="outline"
            onClick={() => setEmailSentStatus(false)}
            className="mt-6"
          >
            Préparer un nouvel email
          </Button>
        </div>
      </div>
    );
  }

  if (!selectedItems.length) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8 text-slate-400 bg-slate-50/50">
        <Inbox className="w-20 h-20 mb-5 text-slate-300" />
        <p className="text-lg font-medium text-slate-500">
          Sélectionnez un ou plusieurs rapports pour préparer l'envoi
        </p>
        <p className="text-sm text-slate-400 mt-1">
          Le contenu de l'email sera généré automatiquement selon vos sélections
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <ScrollArea className="flex-grow h-full">
        <div className="p-6 space-y-6">
          {!selectedTemplate && (
            <div className="flex flex-col items-center text-red-700 bg-red-50 p-5 rounded-lg border border-red-200 shadow-sm m-6">
              <p className="mt-1 text-sm text-red-500 text-center">
                Vous devez sélectionner un modèle de mail.
              </p>
            </div>
          )}
          <TemplateSelector
            selectedTemplate={selectedTemplate}
            setSelectedTemplate={setSelectedTemplate}
            templates={templates}
          />

          <div
            className={`space-y-6 ${
              !selectedTemplate ? "opacity-50 pointer-events-none" : ""
            }`}
          >
            <div className="flex justify-center">
              <Dialog>
                <DialogTrigger asChild>
                  <Button
                    variant="outline"
                    size="lg"
                    className="bg-white border border-gray-300 text-gray-800 font-medium px-8 py-3 rounded-lg shadow-sm hover:bg-gray-50 hover:border-gray-400 transition-colors duration-150"
                  >
                    <BookUser className="!w-5 !h-5 mr-3" color="#2563eb" />
                    Annuaire des contacts
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-h-[95vh] !max-w-5xl">
                  <div className="overflow-hidden h-[calc(95vh-80px)]">
                    <EmailSelector
                      emailsByRole={emailsByRole}
                      selectedTo={toEmails.map((e) => e.value).filter(Boolean)}
                      selectedCc={ccEmails.map((e) => e.value).filter(Boolean)}
                      onChangeTo={(emails) =>
                        setToEmails(
                          emails.length > 0
                            ? emails.map((v, i) => ({ id: i + 1, value: v }))
                            : [{ id: 1, value: "" }],
                        )
                      }
                      onChangeCc={(emails) => {
                        const newEmails = emails.map((v, i) => ({
                          id: i + 1,
                          value: v,
                        }));
                        setCcEmails(
                          newEmails.length > 0
                            ? newEmails
                            : [{ id: 1, value: "" }],
                        );
                      }}
                      targetUser={selectedRapportsInfo[0]?.to}
                    />
                  </div>
                </DialogContent>
              </Dialog>
            </div>

            <div className="grid grid-cols-2 gap-6">
              <EmailRecipients
                type="À"
                emails={toEmails}
                setEmails={(emails) => handleEmailsChange(emails, "to")}
              />
              <EmailRecipients
                type="CC"
                emails={ccEmails}
                setEmails={(emails) => handleEmailsChange(emails, "cc")}
              />
            </div>
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="font-medium">Sujet</label>
                {/* Le sujet doit rester modifiable dès qu'un modèle est
                    sélectionné, y compris dans la variante "readonly"
                    (page Emails Valides). */}
                <Input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Sujet du mail"
                  disabled={!selectedTemplate}
                />
              </div>

              <div className="space-y-2">
                <label className="font-medium">Contenu</label>
                {/* Le corps reste modifiable dans les deux variantes :
                    « editable » (modifications consultant) et « readonly »
                    (rapports validés). Le contenu généré (tableaux d'erreurs,
                    signature) n'est qu'un point de départ que l'on ajuste avant
                    l'envoi. */}
                <EmailEditor initialContent={content} onChange={setContent} />
              </div>

              <div className="space-y-2">
                <label className="font-medium">Pièces jointes</label>
                <EmailAttachments
                  attachments={selectedRapportsInfo}
                  onExtensionToggle={handleExtensionToggle}
                  onSizeExceeded={setIsSizeExceeded}
                />
              </div>

              {/* Documents supplémentaires (variante readonly / valides) */}
              {isReadonly && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <PaperclipIcon className="h-5 w-5 text-blue-600" />
                    <label className="font-medium text-gray-700">
                      Documents supplémentaires
                    </label>
                  </div>
                  <FileUploadInput onUpload={handleFileUpload} />
                  {uploadedFiles.length > 0 && (
                    <div className=" mt-4 mb-5">
                      {uploadedFiles.map((file) => (
                        <FilePreview
                          key={file.id}
                          file={file}
                          onDelete={handleFileDelete}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="mb-2 -mt-5 px-8">
          {errors.length > 0 ? (
            <div className="space-y-4">
              <div className="bg-white border border-red-200 rounded-lg overflow-hidden">
                <div className="p-4 border-b border-red-100 bg-red-50 flex items-center gap-3">
                  <AlertCircle className="h-5 w-5 text-red-500" />
                  <h3 className="font-medium text-red-900">
                    L'email ne peut pas être envoyé
                  </h3>
                </div>
                <div className="p-4 space-y-4">
                  {errors.map((error, index) => (
                    <div key={index}>
                      <p className="text-red-600 font-medium mb-2 flex items-center gap-2">
                        <error.icon className="h-4 w-4" />
                        {error.message}
                      </p>
                      {error.details && (
                        <div className="ml-6 flex flex-wrap gap-2">
                          {error.type === "duplicate_emails" &&
                            error.details.duplicates.map((email, i) => (
                              <Badge
                                key={i}
                                className="bg-orange-50 text-orange-700 border-orange-200"
                              >
                                {email}
                              </Badge>
                            ))}
                          {error.type === "invalid_emails" && (
                            <>
                              {error.details.to.map((email, i) => (
                                <Badge
                                  key={`to-${i}`}
                                  className="bg-red-50 text-red-700 border-red-200"
                                >
                                  {email} (À)
                                </Badge>
                              ))}
                              {error.details.cc.map((email, i) => (
                                <Badge
                                  key={`cc-${i}`}
                                  className="bg-red-50 text-red-700 border-red-200"
                                >
                                  {email} (CC)
                                </Badge>
                              ))}
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <SendMailConfirmDialog
              toEmails={toEmails}
              ccEmails={ccEmails}
              subject={subject}
              content={content}
              selectedRapportsInfo={selectedRapportsInfo}
              uploadedFiles={isReadonly ? uploadedFiles : []}
              status={isReadonly ? 1 : 7}
              emailType={
                isReadonly ? "Rapports adhérents" : "Rapports consultants"
              }
              onSuccess={handleEmailSuccess}
            />
          )}
        </div>
      </ScrollArea>
    </div>
  );
};
