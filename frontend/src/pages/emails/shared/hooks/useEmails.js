import { useState, useEffect } from 'react';
import axios from 'axios';

export const useEmails = () => {
    const [emailsByRole, setEmailsByRole] = useState({});
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        const fetchEmails = async () => {
            try {
                const response = await axios.get('https://giget.fr/api/users/emails');
                setEmailsByRole(response.data);
            } catch (err) {
                setError(err.message);
                console.error('Erreur lors de la récupération des emails:', err);
            } finally {
                setLoading(false);
            }
        };

        fetchEmails();
    }, []);

    const getEmailsByUsername = (username) => {
        // Parcourir tous les rôles pour trouver l'utilisateur
        for (const role in emailsByRole) {
            const user = emailsByRole[role].find(u => u.username === username);
            if (user) {
                return user.emails;
            }
        }
        return [];
    };

    return {
        emailsByRole,
        loading,
        error,
        getEmailsByUsername
    };
};
