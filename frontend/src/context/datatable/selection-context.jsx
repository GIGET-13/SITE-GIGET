import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const SelectionContext = createContext();

export const SelectionProvider = ({ children, data, allRows }) => {
    const [selectedRows, setSelectedRows] = useState([]);
    const sourceRows = useMemo(() => {
        if (Array.isArray(data)) {
            return data;
        }

        if (Array.isArray(allRows)) {
            return allRows;
        }

        return [];
    }, [allRows, data]);

    useEffect(() => {
        const availableIds = new Set(sourceRows.map((row) => row?._id).filter(Boolean));
        setSelectedRows((prev) => prev.filter((id) => availableIds.has(id)));
    }, [sourceRows]);

    const handleToggleRow = (id, checked) => {
        setSelectedRows(prev => {
            if (checked) {
                return [...prev, id];
            } else {
                return prev.filter(rowId => rowId !== id);
            }
        });
    };

    const handleToggleAll = (checked) => {
        if (checked) {
            const allIds = sourceRows.map(row => row._id);
            setSelectedRows(allIds);
        } else {
            setSelectedRows([]);
        }
    };

    const clearSelection = () => {
        setSelectedRows([]);
    };

    return (
        <SelectionContext.Provider value={{ selectedRows, handleToggleRow, handleToggleAll, clearSelection }}>
            {children}
        </SelectionContext.Provider>
    );
};

export const useSelection = () => useContext(SelectionContext);
