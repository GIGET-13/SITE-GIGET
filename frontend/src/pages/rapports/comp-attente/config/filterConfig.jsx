export const filterConfig = {
    date: { type: "date", label: "Date" },
    category: {
        type: "multiSelect",
        label: "Catégorie",
        placeholder: "Filtrer par catégorie",
    },
    localisation: {
        type: "multiSelect",
        label: "Localisation",
        placeholder: "Filtrer par localisation",
    },
    residency: {
        type: "multiSelect",
        label: "Résidence",
        placeholder: "Filtrer par résidence",
    },
    from: {
        type: "multiSelect",
        label: "De",
        placeholder: "Filtrer par expéditeur",
    },
    extensions: {
        type: "multiSelect",
        label: "Extensions",
        placeholder: "Filtrer par extension",
    },
};
