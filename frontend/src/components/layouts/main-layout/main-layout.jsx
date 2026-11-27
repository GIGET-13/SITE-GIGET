import { useEffect } from "react";
import { AppSidebar } from "@/components/layouts/main-layout/ui/app-sidebar";
import { Separator } from "@/components/ui/separator";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { ModeToggle } from "@/components/dark-mode/mode-toggle";
import { useTheme } from "@/components/dark-mode/theme-provider";
import { useLocation, useNavigate, Outlet } from "react-router-dom";
import useAuthUser from "react-auth-kit/hooks/useAuthUser";
import { resolveAuthUser } from "@/utils/auth-kit";
import { writeGigetLandingPath } from "@/utils/portal-session";
import { toast } from "@/components/toast";
import useSignOut from "react-auth-kit/hooks/useSignOut";

export default function MainLayout() {
  const { theme } = useTheme();
  const navigate = useNavigate();
  const signOut = useSignOut();
  const location = useLocation();
  const authUser = resolveAuthUser(useAuthUser());

  // Mémoire de la dernière page du back-office : elle est restaurée quand
  // l'utilisateur revient dans l'espace GIGET depuis « Mon espace personnel ».
  useEffect(() => {
    if (!authUser?.username) return;

    writeGigetLandingPath(authUser.username, `${location.pathname}${location.search}`);
  }, [authUser?.username, location.pathname, location.search]);

  useEffect(() => {
    document.documentElement.classList.remove("light", "dark");
    if (theme === "system") {
      const systemTheme = window.matchMedia("(prefers-color-scheme: dark)")
        .matches
        ? "dark"
        : "light";
      document.documentElement.classList.add(systemTheme);
    } else {
      document.documentElement.classList.add(theme);
    }
  }, [theme]);

  const handleLogout = () => {
    // `/deconnexion` purge la session du hub **et** la mémoire d'espace : sans
    // cela, giget.fr resterait authentifié et reconnecterait l'utilisateur.
    signOut();
    navigate("/deconnexion");
    toast.success("Déconnexion réussie!", {
      description: "Vous êtes maintenant déconnecté.",
    });
  };

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <header className="flex h-16 shrink-0 items-center gap-2 transition-[width,height] ease-linear border-b border-gray dark:border-gray group-has-[[data-collapsible=icon]]/sidebar-wrapper:h-12">
          <div className="flex items-center gap-2 px-4 w-full">
            <SidebarTrigger className="-ml-1" />
            {/* <ModeToggle /> */}
            <Separator orientation="vertical" className="mr-2 h-4" />

            <div className="flex-1" />

            <Button
              onClick={handleLogout}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              Déconnexion
            </Button>
          </div>
        </header>

        <div className="flex flex-1 flex-col gap-4">
          <div className="min-h-[100vh] flex-1 rounded-xl md:min-h-min p-2">
            <Outlet />
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
