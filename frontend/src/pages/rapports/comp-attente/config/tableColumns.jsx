import { ExtensionRenderer } from "@/components/datatable/renderers/extension-renderer";
import { RapportsPdfRenderer } from "@/components/datatable/renderers/rapports-pdf-renderer";
import { Settings } from "lucide-react";
import { createContext, useContext as useReactContext } from "react";
import { SelectionHeaderRenderer } from "@/components/datatable/renderers/selection-renderer";
import { SelectionRenderer } from "@/components/datatable/renderers/selection-renderer";
import { ReserveCell } from "../components/ReserveCell";

export const RapportsContext = createContext({
  refreshData: async () => {},
  rapports: [],
  isRapportEditDialogOpen: false,
  setIsRapportEditDialogOpen: () => {},
  currentEditedRapportId: null,
  setCurrentEditedRapportId: () => {},
  onEditRapport: (rapportId) => {},
  selectedIdsForDeletion: {},
  setSelectedIdsForDeletion: () => {},
});

const ActionCell = ({ row }) => {
  const { onEditRapport } = useReactContext(RapportsContext);

  return (
    <div className="flex gap-2 items-center">
      <RapportsPdfRenderer id={row._id} />
      <button
        className="p-1.5 bg-gray-100 rounded-full hover:bg-gray-200 transition-colors"
        onClick={() => onEditRapport(row._id)}
        aria-label="Modifier le rapport"
      >
        <Settings size={18} className="text-gray-600" />
      </button>
    </div>
  );
};

export const tableColumns = [
  {
    key: "selection",
    header: ({ filteredRowIds }) => (
      <SelectionHeaderRenderer filteredRowIds={filteredRowIds} />
    ),
    sortable: false,
    width: "min-w-[40px] md:w-[5%]",
    render: (value, row) => <SelectionRenderer row={row} />,
  },
  {
    key: "name",
    header: "Nom",
    sortable: true,
    // −20 % (25 % → 20 %) : la place libérée profite aux colonnes suivantes.
    width: "min-w-[220px] md:w-[20%]",
    render: (value) => (
      <div className="whitespace-normal break-words">{value}</div>
    ),
  },

  {
    key: "date",
    header: "Date",
    sortable: true,
       width: "w-[130px] md:w-[10%]",
  },
  {
    key: "to",
    header: "Adhérent",
    sortable: true,
    width: "min-w-[160px] md:w-[7%]",
    render: (value) => (
      <div className="whitespace-normal break-words">{value}</div>
    ),
  },
  {
    // État du pré-remplissage des réserves : renseigné au scan AA SITE (ou par
    // le rattrapage des rapports déjà en attente), puis complété (association
    // prestataire/adhérent) depuis la modale de validation.
    key: "reserve_sync_status",
    header: "Réserve",
    sortable: false,
    width: "min-w-[220px] md:w-[18%]",
    render: (_value, row) => <ReserveCell row={row} />,
  },
  {
    key: "category",
    header: "Catégorie",
    sortable: true,
    width: "min-w-[120px] md:w-[8%]",
  },
  {
    key: "residency",
    header: "Résidence",
    sortable: true,
    width: "min-w-[160px] md:w-[7%]",
    render: (value) => (
      <div className="whitespace-normal break-words">{value}</div>
    ),
  },
  {
    key: "localisation",
    header: "Localisation",
    sortable: true,
    width: "min-w-[160px] md:w-[7%]",
    render: (value) => (
      <div className="whitespace-normal break-words">{value}</div>
    ),
  },
  {
    key: "extensions",
    header: "Extensions",
    sortable: false,
    width: "min-w-[90px] md:w-[8%]",
    render: (extensions) => (
      <div className="flex flex-col items-start gap-1">
        {extensions?.map((ext, index) => (
          <ExtensionRenderer key={index} ext={ext} />
        ))}
      </div>
    ),
  },
  {
    key: "actions",
    header: "Actions",
    sortable: false,
    width: "min-w-[90px] md:w-[10%]",
    render: (value, row) => <ActionCell row={row} />,
  },
];
