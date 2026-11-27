import { useState, useEffect } from 'react';
import axios from 'axios';

const TEMPLATE_SETS = {
  // Variante editable
  editable: ["ERREURS CONSULTANT"],
  // Variante readonly (Task 5)
  readonly: [
    "RAPPORTS VD",
    "RAPPORTS CTQ",
    "LEVEE DES RESERVES",
    "RECEPTION TRAVAUX",
    "CONTROLE PAG",
  ],
};

export const useEmailTemplate = (variant = "editable") => {
    const [templates, setTemplates] = useState([]);
    const [selectedTemplate, setSelectedTemplate] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchTemplates = async () => {
            try {
                const allowedTemplates =
                    TEMPLATE_SETS[variant] || TEMPLATE_SETS.editable;
                const response = await axios.get('https://giget.fr/api/templates/emails');
                const filteredTemplates = response.data.templates.filter(
                    template => allowedTemplates.includes(template.button)
                );
                setTemplates(filteredTemplates);

                // Sélection automatique du template "ERREURS CONSULTANT"
                // (uniquement en variante editable ; rien présélectionné en readonly)
                if (variant !== "readonly" && filteredTemplates.length > 0) {
                    const errorTemplate = filteredTemplates.find(t => t.button === "ERREURS CONSULTANT");
                    if (errorTemplate) {
                        setSelectedTemplate(errorTemplate._id);
                    }
                }
            } catch (error) {
                console.error('Erreur lors de la récupération des templates:', error);
            } finally {
                setLoading(false);
            }
        };

        fetchTemplates();
    }, [variant]);

    return {
        templates,
        selectedTemplate,
        setSelectedTemplate,
        loading
    };
};
