import { useState, useEffect } from 'react';

export const useGroupesSelection = (rapports) => {
    const [groupes, setGroupes] = useState({});
    const [selectedGroup, setSelectedGroup] = useState(null);
    const [selectedItems, setSelectedItems] = useState([]);
    const [expandedGroups, setExpandedGroups] = useState({});

    // Regroupement par destinataire
    useEffect(() => {
        const regroup = {};
        rapports.forEach((r) => {
            if (!regroup[r.to]) regroup[r.to] = [];
            regroup[r.to].push(r);
        });
        setGroupes(regroup);

        const initExp = Object.keys(regroup).reduce((acc, to) => {
            acc[to] = false;
            return acc;
        }, {});
        setExpandedGroups(initExp);

        setSelectedGroup(null);
        setSelectedItems([]);
    }, [rapports]);

    const handleSelectGroup = (to, e) => {
        e.stopPropagation();
        const ids = groupes[to].map((r) => r._id);
        const allSelected = ids.every((id) => selectedItems.includes(id));

        if (allSelected) {
            setSelectedItems((prev) => prev.filter((id) => !ids.includes(id)));
            setSelectedGroup(null);
        } else {
            const other = selectedItems.filter((id) => !ids.includes(id));
            setSelectedItems([...other, ...ids]);
            setSelectedGroup(to);

            // Déploie le groupe sélectionné et ferme les autres
            setExpandedGroups((prev) => {
                const newState = {};
                Object.keys(prev).forEach((key) => {
                    newState[key] = key === to;
                });
                return newState;
            });
        }
    };

    const handleSelectItem = (to, id, e) => {
        e.stopPropagation();
        setSelectedItems((prev) => {
            const newSel = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
            const ids = groupes[to].map((r) => r._id);
            const selectedInGroup = ids.filter((x) => newSel.includes(x));
            setSelectedGroup(selectedInGroup.length === 0 ? null : to);
            return newSel;
        });
    };

    const toggleGroupExpand = (to, e, forcedState = null) => {
        e.stopPropagation();
        setExpandedGroups((prev) => ({
            ...prev,
            [to]: forcedState !== null ? forcedState : !prev[to],
        }));
    };

    const isGroupFullySelected = (to) => {
        const ids = groupes[to].map((r) => r._id);
        return ids.length > 0 && ids.every((id) => selectedItems.includes(id));
    };

    const isGroupPartial = (to) => {
        const ids = groupes[to].map((r) => r._id);
        return ids.some((id) => selectedItems.includes(id)) && !ids.every((id) => selectedItems.includes(id));
    };

    return {
        groupes,
        selectedGroup,
        selectedItems,
        expandedGroups,
        handleSelectGroup,
        handleSelectItem,
        toggleGroupExpand,
        isGroupFullySelected,
        isGroupPartial,
        setSelectedItems,     // Exposer ces setters
        setSelectedGroup,     // pour le reset
    };
};
