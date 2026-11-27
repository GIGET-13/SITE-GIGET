import React, { useState } from "react";
import axios from "axios";
import * as Dialog from "@radix-ui/react-dialog";
import { motion, AnimatePresence } from "framer-motion";
import { Eye, X, Maximize2, Minimize2 } from "lucide-react";

export const RapportsPdfRenderer = ({ id }) => {
  const [showModal, setShowModal] = useState(false);
  const [modalContent, setModalContent] = useState(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const handleViewReport = async () => {
    setModalLoading(true);
    setShowModal(true);
    try {
      // On récupère le PDF brut
      const response = await axios.get(
        `/api/rapports/${id}/file`,
        { responseType: "arraybuffer" }
      );
      const blob = new Blob([response.data], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      setModalContent({ url });
    } catch (err) {
      console.error(err);
      setModalContent({ error: "Erreur de chargement du rapport" });
    } finally {
      setModalLoading(false);
    }
  };

  return (
    <>
      <button
        onClick={handleViewReport}
        className="h-10 w-10 flex justify-center items-center cursor-pointer"
      >
        <Eye className="h-8 w-8 text-blue-500" />
      </button>

      <AnimatePresence>
        {showModal && (
          <Dialog.Root
            open={showModal}
            onOpenChange={(open) => {
              setShowModal(open);
              if (!open) setIsFullscreen(false);
            }}
          >
            <Dialog.Portal>
              <Dialog.Overlay className="fixed inset-0 bg-gray-100/75 backdrop-blur-sm z-[60]" />{" "}
              <Dialog.Content
                asChild
                className="z-[60]"
                onEscapeKeyDown={(event) => {
                  if (isFullscreen) {
                    event.preventDefault();
                    setIsFullscreen(false);
                  }
                }}
              >
                <motion.div
                  initial={{ opacity: 0, y: 50 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -50 }}
                  transition={{ duration: 0.3 }}
                  className={
                    isFullscreen
                      ? "fixed inset-0 h-screen w-screen max-w-none rounded-none bg-white p-6 shadow-2xl"
                      : "h-[90vh] fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-white rounded-xl shadow-2xl max-w-4xl w-full p-8"
                  }
                >
                  <div className="absolute top-4 right-4 z-10 flex items-center gap-2">
                    <button
                      onClick={() => setIsFullscreen((value) => !value)}
                      title={isFullscreen ? "Réduire" : "Plein écran"}
                      aria-label={isFullscreen ? "Réduire" : "Plein écran"}
                      className="rounded-full bg-white/90 p-1 text-gray-600 shadow hover:text-gray-900"
                    >
                      {isFullscreen ? (
                        <Minimize2 className="w-6 h-6" />
                      ) : (
                        <Maximize2 className="w-6 h-6" />
                      )}
                    </button>
                    <button
                      onClick={() => setShowModal(false)}
                      title="Fermer"
                      aria-label="Fermer"
                      className="text-red-500 hover:text-red-700"
                    >
                      <X className="w-6 h-6" />
                    </button>
                  </div>
                  {modalLoading ? (
                    <div className="flex justify-center items-center h-64">
                      <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                    </div>
                  ) : modalContent ? (
                    <embed
                      src={modalContent.url}
                      type="application/pdf"
                      width="100%"
                      height="100%"
                      className="rounded-md"
                    />
                  ) : (
                    <p>Pas de contenu disponible</p>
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
