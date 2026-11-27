import { useState } from 'react';
import axios from 'axios';
import { toast } from '@/components/toast';
import { getApiErrorMessage } from '@/utils/api-error';

export const useUserActions = (onUserDeleted) => {
    const [deleteDialog, setDeleteDialog] = useState({ isOpen: false, user: null });
    const [isDeleting, setIsDeleting] = useState(false);

    const openDeleteDialog = (user) => {
        setDeleteDialog({ isOpen: true, user });
    };

    const closeDeleteDialog = () => {
        setDeleteDialog({ isOpen: false, user: null });
    };

    const confirmDelete = async () => {
        if (!deleteDialog.user) return;

        setIsDeleting(true);
        try {
            await axios.delete(`https://giget.fr/api/users/${deleteDialog.user._id}`);

            // Utiliser la fonction callback pour supprimer l'utilisateur
            onUserDeleted(deleteDialog.user._id);

            // Toast de succès
            toast.success('Utilisateur supprimé !', {
                description: `${deleteDialog.user.username} a été supprimé avec succès.`
            });

            closeDeleteDialog();
        } catch (error) {
            console.error('Erreur lors de la suppression:', error);

            // Toast d'erreur
            toast.error('Échec de la suppression', {
                description: getApiErrorMessage(error) || 'Une erreur est survenue lors de la suppression.'
            });
        } finally {
            setIsDeleting(false);
        }
    };

    return {
        deleteDialog,
        isDeleting,
        openDeleteDialog,
        closeDeleteDialog,
        confirmDelete
    };
};
