import { useState } from "react";
import { Datatable } from "@/components/datatable/datatable";
import { AddEditUser } from "./user_comp/AddEditUser";
import { DeleteUserDialog } from "./user_comp/DeleteUserDialog";
import { useUserActions } from "./user_comp/hooks/useUserActions";
import { useUsers } from "./user_comp/hooks/useUsers";
import { UserAvatar } from "./user_comp/components/UserAvatar";
import { EmailList } from "./user_comp/components/EmailList";
import { AliasList } from "./user_comp/components/AliasList";
import { UserActions } from "./user_comp/components/UserActions";
import { Button } from "@/components/ui/button";
import { UserPlus } from "lucide-react";

export const UsersPage = () => {
  const {
    loaded,
    users,
    expandedEmails,
    setExpandedEmails,
    expandedAliases,
    setExpandedAliases,
    updateUser,
    addUser,
    removeUser,
  } = useUsers();

  const [dialogState, setDialogState] = useState({ isOpen: false, user: null });

  const {
    deleteDialog,
    isDeleting,
    openDeleteDialog,
    closeDeleteDialog,
    confirmDelete,
  } = useUserActions(removeUser);

  const handleUserSaved = (savedUser) => {
    if (dialogState.user) {
      updateUser(savedUser);
    } else {
      addUser(savedUser);
    }
    setDialogState({ isOpen: false, user: null });
  };

  const columns = [
    {
      key: "avatar",
      header: "Avatar",
      sortable: false,
      width: "w-[80px] md:w-[8%]",
      render: (value, row) => <UserAvatar user={row} />,
    },
    {
      key: "username",
      header: "Nom",
      sortable: true,
      width: "w-[00px] md:w-[20%]",
    },
    {
      key: "initiale",
      header: "Initiales",
      sortable: true,
      width: "w-[100px] md:w-[7%]",
      render: (initiale) =>
        initiale ? (
          <span className="px-2 py-1 bg-gray-100 text-gray-700 rounded-md text-sm font-medium border border-gray-200 shadow-sm">
            {initiale}
          </span>
        ) : (
          <span>-</span>
        ),
      filter: {
        type: "multiSelect",
        label: "Initiales",
        placeholder: "Filtrer par initiales",
      },
      highlight: true,
    },
    {
      key: "role",
      header: "Rôle",
      sortable: true,
      width: "w-[180px] md:w-[10%]",
      filter: {
        type: "multiSelect",
        label: "Rôle",
        placeholder: "Filtrer par rôle",
      },
    },
    {
      key: "emails",
      header: "Emails",
      sortable: true,
      width: "w-[230px] md:w-[15%]",
      render: (emails, row) => (
        <EmailList
          emails={emails}
          userId={row._id}
          expandedEmails={expandedEmails}
          setExpandedEmails={setExpandedEmails}
        />
      ),
      filter: {
        type: "text",
        label: "Email",
        placeholder: "Rechercher un email",
      },
      highlight: true,
    },
    {
      key: "aliases",
      header: "Alias",
      sortable: true,
      width: "w-[150px] md:w-[18%]",
      render: (aliases, row) => (
        <AliasList
          aliases={aliases}
          userId={row._id}
          expandedAliases={expandedAliases}
          setExpandedAliases={setExpandedAliases}
        />
      ),
      filter: {
        type: "text",
        label: "Alias",
        placeholder: "Rechercher un alias",
      },
      highlight: true,
    },
    {
      key: "actions",
      header: "Actions",
      sortable: false,
      width: "w-[100px] md:w-[10%]",
      render: (value, row) => (
        <UserActions
          user={row}
          onEdit={(user) => setDialogState({ isOpen: true, user })}
          onDelete={openDeleteDialog}
        />
      ),
    },
  ];

  if (!loaded) {
    return (
      <div className="flex justify-center items-center min-h-[80vh]">
        <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <>
      <Datatable
        title="Utilisateurs"
        columns={columns}
        data={users}
        actions={() => (
          <div className="flex justify-end gap-2 flex-wrap">
            <Button
              onClick={() => setDialogState({ isOpen: true, user: null })}
              className="bg-green-600 hover:bg-green-700 text-white font-medium px-4 py-2 rounded-lg shadow-md transition-all duration-200 flex items-center gap-2"
            >
              <UserPlus className="h-4 w-4" />
              Nouvel utilisateur
            </Button>
          </div>
        )}
      />

      <AddEditUser
        isOpen={dialogState.isOpen}
        onClose={() => setDialogState({ isOpen: false, user: null })}
        user={dialogState.user}
        onSuccess={handleUserSaved}
      />

      <DeleteUserDialog
        isOpen={deleteDialog.isOpen}
        user={deleteDialog.user}
        onClose={closeDeleteDialog}
        onConfirm={confirmDelete}
        isDeleting={isDeleting}
      />
    </>
  );
};
