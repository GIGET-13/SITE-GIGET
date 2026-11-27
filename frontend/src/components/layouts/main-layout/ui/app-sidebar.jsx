import React, { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import useAuthUser from "react-auth-kit/hooks/useAuthUser";
import useSignOut from "react-auth-kit/hooks/useSignOut";
import { toast } from "@/components/toast";
import { resolveAuthUser } from "@/utils/auth-kit";

import {
  Users,
  FileCheck,
  FileClock,
  FileWarning,
  MailCheck,
  MailWarning,
  History,
  ClipboardList,
} from "lucide-react";

import { NavMain } from "@/components/layouts/main-layout/ui/nav-main";
import { UserCard } from "@/components/layouts/main-layout/ui/user-card";
import { resolvePortalAccessForUser } from "@/config/portal-access";
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarRail,
} from "@/components/ui/sidebar";

export function AppSidebar(props) {
  // Récupère l'utilisateur auth
  const authUser = useAuthUser();
  const user = resolveAuthUser(authUser);
  const navigate = useNavigate();
  const signOut = useSignOut();

  useEffect(() => {
    if (!user) {
      signOut();
      navigate("/connexion");
      toast.success("Vous avez été déconnecté !");
    }
  }, [user, navigate, signOut]);

  // Pendant la redirection, on ne rend rien
  if (!user) return null;

  // Fonction récursive qui filtre tous les items et sous-items
  function filterByRole(items, role) {
    return items
      .map((item) => {
        // Si allowedRoles défini et que le rôle n'est pas autorisé, on supprime
        if (item.allowedRoles && !item.allowedRoles.includes(role)) {
          return null;
        }
        // Sinon, on filtre les enfants s'ils existent
        if (item.items) {
          const children = filterByRole(item.items, role);
          if (children.length === 0) return null;
          return { ...item, items: children };
        }
        return item;
      })
      .filter(Boolean);
  }

  // Définition de tous les items avec leur allowedRoles
  const allNavItems = [
    {
      title: "Utilisateurs",
      url: "/admin/utilisateurs",
      icon: Users,
      allowedRoles: ["Administrateur"],
    },
    {
      title: "Rapports",
      icon: FileCheck,
      allowedRoles: ["Administrateur", "Consultant", "Adhérent"],
      items: [
        {
          title: "Valides",
          url: "/admin/rapports/valides",
          icon: FileCheck,
          allowedRoles: ["Administrateur", "Consultant", "Adhérent"],
        },
        {
          title: "En attente",
          url: "/admin/rapports/en_attente",
          icon: FileClock,
          allowedRoles: ["Administrateur"],
        },
        {
          title: "Modifications consultant",
          url: "/admin/rapports/modifications_consultant",
          icon: FileWarning,
          allowedRoles: ["Administrateur"],
        },
      ],
    },
    {
      title: "Emails",
      icon: MailCheck,
      allowedRoles: ["Administrateur"],
      items: [
        {
          title: "Adhérents",
          url: "/admin/emails/rapports_valides",
          icon: MailCheck,
          allowedRoles: ["Administrateur"],
        },
        {
          title: "Consultants",
          url: "/admin/emails/rapports_modifications_consultant",
          icon: MailWarning,
          allowedRoles: ["Administrateur"],
        },
        {
          title: "Historique",
          url: "/admin/emails/historique",
          icon: History,
          allowedRoles: ["Administrateur"],
        },
      ],
    },
    {
      // Espace de consultation des réserves : un prestataire voit les siennes,
      // un adhérent celles de ses prestataires ; l'administrateur et le
      // consultant voient l'intégralité (périmètre calculé côté serveur).
      title: "Réserves",
      url: "/admin/reserves",
      icon: ClipboardList,
      allowedRoles: [
        "Administrateur",
        "Consultant",
        "Adhérent",
        "Prestataire",
        "Sous-Prestataire",
      ],
    },
  ];

  // On applique le filtre sur allNavItems
  const navItems = filterByRole(allNavItems, user.role);

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <UserCard
          userData={{
            name: user.username,
            portalAccess: resolvePortalAccessForUser(user),
          }}
        />
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={navItems} />
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  );
}
