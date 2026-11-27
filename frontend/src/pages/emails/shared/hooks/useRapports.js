import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';

export const useRapports = (userId, status = 7) => {
    const [rapports, setRapports] = useState([]);
    const [loading, setLoading] = useState(false);

    const fetchRapports = useCallback(async () => {
        if (!userId) return;
        setLoading(true);
        try {
            const response = await axios.get(`https://giget.fr/api/rapports/status?status=${status}&userId=${userId}`);
            setRapports(response.data);
            return response.data; // Retourner les données pour confirmation
        } catch (err) {
            console.error(err);
            return null;
        } finally {
            setLoading(false);
        }
    }, [userId, status]);

    // Initial fetch
    useEffect(() => {
        fetchRapports();
    }, [fetchRapports]);

    return {
        rapports,
        loading,
        refetch: fetchRapports // Assurer que c'est la même fonction
    };
};
