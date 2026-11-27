import { useState, useEffect } from "react";
import axios from "axios";

export const useUsers = () => {
    const [loaded, setLoaded] = useState(false);
    const [users, setUsers] = useState([]);
    const [expandedEmails, setExpandedEmails] = useState({});
    const [expandedAliases, setExpandedAliases] = useState({});

    const fetchUsers = async () => {
        try {
            const response = await axios.get("https://giget.fr/api/users");
            setUsers(response.data);
        } catch (error) {
            console.error("Erreur de chargement des utilisateurs :", error);
        } finally {
            setLoaded(true);
        }
    };

    useEffect(() => {
        fetchUsers();
    }, []);

    const updateUser = (updatedUser) => {
        setUsers((prev) =>
            prev.map((user) => (user._id === updatedUser._id ? updatedUser : user))
        );
    };

    const addUser = (newUser) => {
        setUsers((prev) => [...prev, newUser]);
    };

    const removeUser = (userId) => {
        setUsers((prev) => prev.filter(user => user._id !== userId));
    };

    return {
        loaded,
        users,
        expandedEmails,
        setExpandedEmails,
        expandedAliases,
        setExpandedAliases,
        updateUser,
        addUser,
        removeUser,
        refetchUsers: fetchUsers
    };
};
