import { useSelection } from "@/context/datatable/selection-context";

export const SelectionRenderer = ({ row }) => {
  const selection = useSelection();
  const selectedRows = selection?.selectedRows || [];
  const handleToggleRow = selection?.handleToggleRow;
  const isSelected = selectedRows.includes(row._id);
  return (
    <input
      type="checkbox"
      checked={isSelected}
      onChange={(e) => handleToggleRow?.(row._id, e.target.checked)}
      disabled={!handleToggleRow}
      className="accent-blue-600 w-4 h-4 cursor-pointer"
    />
  );
};

export const SelectionHeaderRenderer = ({ filteredRowIds = [] }) => {
  const selection = useSelection();
  const selectedRows = selection?.selectedRows || [];
  const handleToggleRow = selection?.handleToggleRow;

  if (!handleToggleRow || !filteredRowIds || filteredRowIds.length === 0) {
    return (
      <input
        type="checkbox"
        checked={false}
        disabled
        className="accent-blue-600 w-4 h-4 cursor-not-allowed"
      />
    );
  }

  const selectedFilteredCount = filteredRowIds.filter((id) =>
    selectedRows.includes(id)
  ).length;
  const allFilteredSelected = selectedFilteredCount === filteredRowIds.length;
  const someFilteredSelected =
    selectedFilteredCount > 0 && !allFilteredSelected;

  const handleChange = (e) => {
    const targetCheckedState = e.target.checked;
    filteredRowIds.forEach((id) => {
      const isCurrentlySelected = selectedRows.includes(id);
      if (isCurrentlySelected !== targetCheckedState) {
        handleToggleRow(id, targetCheckedState);
      }
    });
  };

  return (
    <input
      type="checkbox"
      checked={allFilteredSelected}
      ref={(input) => {
        // Pour gérer l'état indéterminé
        if (input) {
          input.indeterminate = someFilteredSelected;
        }
      }}
      onChange={handleChange}
      className="accent-blue-600 w-4 h-4 cursor-pointer"
    />
  );
};
