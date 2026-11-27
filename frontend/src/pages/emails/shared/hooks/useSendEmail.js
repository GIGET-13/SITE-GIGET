import { useState } from 'react';
import axios from 'axios';
import { toast } from "@/components/toast";
import { getApiErrorMessage } from "@/utils/api-error";


export const useSendEmail = (onSuccess) => {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    const sendEmail = async (emailData) => {
        setLoading(true);
        setError(null);

        try {
            const response = await axios.post('https://giget.fr/api/emails/send', emailData);

            if (response.data.success) {
                toast.success("Email envoyé !", {
                    description: response.data.message
                });
                if (onSuccess) {
                    onSuccess(response.data);
                }
            }

            return response.data;
        } catch (err) {
            const errorMessage = getApiErrorMessage(err) || 'Une erreur est survenue lors de l\'envoi';
            setError(errorMessage);
            toast.error("Erreur !", {
                description: errorMessage
            });
            throw err;
        } finally {
            setLoading(false);
        }
    };

    return { sendEmail, loading, error };
};
