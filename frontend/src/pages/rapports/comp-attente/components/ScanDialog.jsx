import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Check, RefreshCw } from "lucide-react";
import { ValidFilesList } from "./ValidFilesList";
import { InvalidFilesList } from "./InvalidFilesList";
import { NoFilesMessage } from "./NoFilesMessage";

export const ScanDialog = ({
  open,
  onOpenChange,
  scanResults,
  activeTab,
  setActiveTab,
  selectedFiles,
  allSelected,
  expandedAdherents,
  scanning,
  onSave,
  onScan,
  toggleSelectFile,
  toggleSelectAll,
  toggleSelectByAdherent,
  setExpandedAdherents,
}) => {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[800px] max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold">
            Résultats du scan AA Site
          </DialogTitle>
        </DialogHeader>

        {scanResults.valides.length === 0 &&
        scanResults.invalides.length === 0 ? (
          <NoFilesMessage />
        ) : (
          <Tabs
            value={activeTab}
            onValueChange={setActiveTab}
            className="w-full"
          >
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger
                value="valides"
                className="flex gap-2 items-center cursor-pointer"
                disabled={scanResults.valides.length === 0}
              >
                <Badge className="h-2 w-2 p-0 rounded-full bg-green-500" />
                Fichiers Valides ({scanResults.valides.length})
              </TabsTrigger>
              <TabsTrigger
                value="invalides"
                className="flex gap-2 items-center cursor-pointer"
                disabled={scanResults.invalides.length === 0}
              >
                <Badge
                  variant="destructive"
                  className="h-2 w-2 p-0 rounded-full"
                />
                Fichiers Invalides ({scanResults.invalides.length})
              </TabsTrigger>
            </TabsList>

            <ScrollArea className="h-[60vh] pr-4" type="always">
              {/* Onglet Valides */}
              <TabsContent value="valides" className="p-4 mt-2">
                <ValidFilesList
                  validFiles={scanResults.valides}
                  selectedFiles={selectedFiles}
                  allSelected={allSelected}
                  expandedAdherents={expandedAdherents}
                  toggleSelectFile={toggleSelectFile}
                  toggleSelectAll={toggleSelectAll}
                  toggleSelectByAdherent={toggleSelectByAdherent}
                  setExpandedAdherents={setExpandedAdherents}
                />
              </TabsContent>

              {/* Onglet Invalides */}
              <TabsContent value="invalides" className="p-4 mt-2">
                <InvalidFilesList invalidFiles={scanResults.invalides} />
              </TabsContent>
            </ScrollArea>
          </Tabs>
        )}

        <DialogFooter className="flex justify-between">
          <Button
            variant="outline"
            onClick={onScan}
            disabled={scanning}
            className="flex items-center gap-2"
          >
            <RefreshCw className="h-4 w-4" />
            Rafraîchir
          </Button>

          {scanResults.valides.length > 0 && (
            <Button
              onClick={onSave}
              disabled={Object.values(selectedFiles).every((v) => !v)}
              className="flex items-center gap-2 bg-green-600 hover:bg-green-700"
            >
              <Check className="h-4 w-4" />
              Enregistrer ({Object.values(selectedFiles).filter(Boolean).length}
              )
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
