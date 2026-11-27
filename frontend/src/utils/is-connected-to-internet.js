import { useState, useEffect } from 'react';

/**
 * Vérifie la connexion Internet en interrogeant un endpoint Google
 * @returns {Promise<boolean>} true si connecté, false sinon
 */
export const checkConnection = async () => {
    try {
        fetch('https://www.google.com/generate_204', { method: 'GET', mode: 'no-cors' });
        return true; // si on arrive ici, la requête a marché
    } catch (error) {
        return false;
    }
};


/**
 * Hook React qui permet de surveiller l'état de la connexion Internet
 * @param {number} interval - Intervalle de vérification en ms (défaut: 5000ms)
 * @returns {boolean} État actuel de la connexion
 */
export const useOnlineStatus = (interval = 5000) => {
    const [isOnline, setIsOnline] = useState(true); // Supposons que l'utilisateur est en ligne par défaut

    useEffect(() => {
        // Vérification initiale
        checkConnection().then(status => setIsOnline(status));

        // Configurer un intervalle pour vérifier périodiquement
        const intervalId = setInterval(async () => {
            const status = await checkConnection();
            setIsOnline(prevStatus => {
                // Ne met à jour l'état que si la valeur change
                if (prevStatus !== status) {
                    console.log(`État de connexion changé: ${status ? 'Connecté' : 'Déconnecté'}`);
                    return status;
                }
                return prevStatus;
            });
        }, interval);

        // Écouter les événements natifs de connectivité du navigateur
        const handleOnline = () => setIsOnline(true);
        const handleOffline = () => setIsOnline(false);

        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);

        // Nettoyer les intervalles et les écouteurs d'événements
        return () => {
            clearInterval(intervalId);
            window.removeEventListener('online', handleOnline);
            window.removeEventListener('offline', handleOffline);
        };
    }, [interval]);

    return isOnline;
};

/**
 * Fonction simplifiée pour vérifier si l'utilisateur est actuellement en ligne
 * @returns {boolean} true si le navigateur détecte une connexion, sinon false
 */
export const isConnectedToInternet = () => {
    return typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean'
        ? navigator.onLine
        : true; // Par défaut, on suppose que l'utilisateur est connecté
};
