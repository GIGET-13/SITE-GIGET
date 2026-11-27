import axios from "axios";

/**
 * Fonction de rafraîchissement du token JWT
 * @param {string} refreshToken - Le token de rafraîchissement
 * @returns {Promise<object>} - Résultat de la requête
 */
export async function refreshAuthToken(refreshToken) {
    try {
        console.log("🔄 Rafraîchissement manuel du token...");
        let response;

        if (!refreshToken) {
            console.error("❌ Refresh token manquant");
            throw new Error("Refresh token manquant");
        }

        response = await axios.post("https://giget.fr/api/auth/refresh", {
            refreshToken,
        });

        console.log("✅ Token rafraîchi avec succès");
        return {
            accessToken: response.data.accessToken,
            refreshToken: response.data.refreshToken,
            expiresIn: response.data.expiresIn || 2524608000,
            refreshExpiresIn: response.data.refreshExpiresIn || 2524608000
        };
    } catch (error) {
        console.error("❌ Échec du rafraîchissement:", error);
        throw error;
    }
}

// Export pour compatibilité avec la configuration existante
export default {
    refreshApiCallback: async ({ refreshToken }) => {
        try {
            const result = await refreshAuthToken(refreshToken);
            return {
                isSuccess: true,
                newAuthToken: result.accessToken,
                newAuthTokenExpireIn: result.expiresIn,
                newRefreshToken: result.refreshToken,
                newRefreshTokenExpiresIn: result.refreshExpiresIn,
            };
        } catch (error) {
            return { isSuccess: false };
        }
    },
    interval: 10
};
