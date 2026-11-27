import React, { useState, useEffect } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { motion, AnimatePresence } from "framer-motion";
import * as Tooltip from "@radix-ui/react-tooltip";
import { Eye, X } from "lucide-react";

// Store global pour conserver les PDFs par nom de fichier
const pdfStore = {};

export const PdfPreviewRenderer = ({
  pdfBase64 = null,
  fileName = null,
  iconSize = "h-8 w-8",
  iconColor = "text-blue-500",
  tooltipText = "Voir le PDF",
}) => {
  const [showModal, setShowModal] = useState(false);

  // Stocker le PDF dans le store global s'il est fourni
  useEffect(() => {
    if (pdfBase64 && fileName) {
      pdfStore[fileName] = pdfBase64;
    }
  }, [pdfBase64, fileName]);

  const handleViewPdf = () => {
    setShowModal(true);
  };

  // Récupérer le PDF soit des props, soit du store global
  const getPdfContent = () => {
    if (pdfBase64) return pdfBase64;
    if (fileName && pdfStore[fileName]) return pdfStore[fileName];
    return null;
  };

  return (
    <>
      <Tooltip.Root>
        <Tooltip.Trigger asChild>
          <button
            onClick={handleViewPdf}
            className="flex justify-center items-center cursor-pointer"
          >
            <Eye className={`${iconSize} ${iconColor}`} />
          </button>
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content
            side="top"
            align="center"
            className="bg-black text-white text-xs rounded-md px-2 py-1 shadow-lg z-50"
          >
            {tooltipText}
            <Tooltip.Arrow className="fill-black" />
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>

      <AnimatePresence>
        {showModal && (
          <Dialog.Root open={showModal} onOpenChange={setShowModal}>
            <Dialog.Portal>
              <Dialog.Overlay className="fixed inset-0 bg-gray-100/75 backdrop-blur-sm z-50" />
              <Dialog.Content asChild>
                <motion.div
                  initial={{ opacity: 0, y: 50 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -50 }}
                  transition={{ duration: 0.3 }}
                  className="h-[90vh] fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 rounded-xl shadow-2xl max-w-4xl w-full p-8 z-50"
                >
                  <button
                    onClick={() => setShowModal(false)}
                    className="absolute top-2 right-2 text-red-500 hover:text-red-700 bg-white rounded-full p-1 z-10"
                  >
                    <X className="w-6 h-6" />
                  </button>

                  {getPdfContent() ? (
                    <embed
                      src={`data:application/pdf;base64,${getPdfContent()}`}
                      type="application/pdf"
                      width="100%"
                      height="100%"
                      className="rounded-md"
                    />
                  ) : (
                    <div className="flex items-center justify-center h-full bg-white rounded-md p-4">
                      <p>Pas de contenu PDF disponible</p>
                    </div>
                  )}
                </motion.div>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        )}
      </AnimatePresence>
    </>
  );
};
