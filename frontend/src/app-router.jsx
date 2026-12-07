import React from "react";
import { Navigate, Route, createBrowserRouter, createRoutesFromElements } from "react-router-dom";

// Layout
import MainLayout from "./components/layouts/main-layout/main-layout";
import PublicOnlyRoute from "./middlewares/public-only-route";
import RequireAuth from "./middlewares/require-auth";
import RequireRole from "./middlewares/require-role";
import PublicSiteApp from "./public-site/app";

// Pages
import { LoginPage } from "./pages/auth/login-page";
import { Page404 } from "./pages/errors/page-404";
import { PageError } from "./pages/errors/page-error";
import Contact from "./public-site/pages/Contact";
import ElevatorServices from "./public-site/pages/ElevatorServices";
import Home from "./public-site/pages/Home";
import Legal from "./public-site/pages/Legal";
import Organization from "./public-site/pages/Organization";
import PlumbingServices from "./public-site/pages/PlumbingServices";
import Privacy from "./public-site/pages/Privacy";

// Espaces GIGET (hub SSO)
import { PortalLogoutPage } from "./pages/portails/portal-logout-page";
import { PortalResumePage } from "./pages/portails/portal-resume-page";
import { SsoRelayPage } from "./pages/portails/sso-relay-page";

// Admin
import { UsersPage } from "./pages/admin/users-page";

import { RapportsEnAttente } from "./pages/rapports/rapports-en-attente";
import { RapportsModifsConsultant } from "./pages/rapports/rapports-modifs-consultant";
// Rapports
import { RapportsValides } from "./pages/rapports/rapports-valides";

import { EmailsHistorique } from "./pages/emails/emails-historique";
import { EmailsModificationsConsultant } from "./pages/emails/emails-modifications-consultant";
// Emails
import { EmailsValides } from "./pages/emails/emails-valides";

// Reserves
import { ReservesPage } from "./pages/reserves/reserves-page";

export const router = createBrowserRouter(
  createRoutesFromElements(
    <Route errorElement={<PageError />}>
      <Route path="/" element={<PublicSiteApp />}>
        <Route index element={<Home />} />
        <Route path="organisation" element={<Organization />} />
        <Route path="ascenseurs" element={<ElevatorServices />} />
        <Route path="plomberie" element={<PlumbingServices />} />
        <Route path="contact" element={<Contact />} />
        <Route path="mentions-legales" element={<Legal />} />
        <Route path="confidentialite" element={<Privacy />} />
      </Route>

      <Route
        path="/connexion"
        element={
          <PublicOnlyRoute>
            <LoginPage />
          </PublicOnlyRoute>
        }
      />
      <Route path="/login" element={<Navigate to="/connexion" replace />} />

      {/*
        Routes d'espace du hub.
        - /sso/relay   : relais SSO, seul chemin de bascule vers VIAE DOMO / API GIGET.
        - /portail     : reprise du dernier espace utilisé.
        - /deconnexion : purge de la session hub (sinon reconnexion automatique).
      */}
      <Route path="/sso/relay" element={<SsoRelayPage />} />
      <Route path="/portail" element={<PortalResumePage />} />
      <Route path="/deconnexion" element={<PortalLogoutPage />} />

      {/* Routes protégées avec MainLayout */}
      <Route
        path="/admin"
        element={
          <RequireAuth>
            <MainLayout />
          </RequireAuth>
        }
      >
        {/* Admin */}
        <Route
          path="utilisateurs"
          element={
            <RequireRole allowedRoles={["Administrateur"]}>
              <UsersPage />
            </RequireRole>
          }
        />

        {/* Rapports */}
        <Route path="rapports">
          <Route
            path="valides"
            element={
              <RequireRole
                allowedRoles={[
                  "Administrateur",
                  "Consultant",
                  "Adhérent",
                  "Plomberie",
                  "Plomberie-Magasinier",
                  "Plomberie-Invité",
                ]}
              >
                <RapportsValides />
              </RequireRole>
            }
          />
          <Route
            path="en_attente"
            element={
              <RequireRole allowedRoles={["Administrateur"]}>
                <RapportsEnAttente />
              </RequireRole>
            }
          />
          <Route
            path="modifications_consultant"
            element={
              <RequireRole allowedRoles={["Administrateur"]}>
                <RapportsModifsConsultant />
              </RequireRole>
            }
          />
        </Route>

        {/* Emails */}
        <Route path="emails">
          <Route
            path="rapports_valides"
            element={
              <RequireRole allowedRoles={["Administrateur"]}>
                <EmailsValides />
              </RequireRole>
            }
          />
          <Route
            path="rapports_modifications_consultant"
            element={
              <RequireRole allowedRoles={["Administrateur"]}>
                <EmailsModificationsConsultant />
              </RequireRole>
            }
          />
          <Route
            path="historique"
            element={
              <RequireRole allowedRoles={["Administrateur"]}>
                <EmailsHistorique />
              </RequireRole>
            }
          />
        </Route>

        {/*
          Espace « Réserves » : une page unique, dont le périmètre (mes réserves /
          les réserves de mes prestataires) est calculé côté serveur à partir du
          rôle.
        */}
        <Route path="reserves">
          <Route
            index
            element={
              <RequireRole
                allowedRoles={[
                  "Administrateur",
                  "Consultant",
                  "Adhérent",
                  "Prestataire",
                  "Sous-Prestataire",
                ]}
              >
                <ReservesPage />
              </RequireRole>
            }
          />
        </Route>

        {/* Redirection par défaut pour /admin */}
        <Route index element={<Navigate to="/admin/utilisateurs" replace />} />
      </Route>

      {/* Route pour 404 */}
      <Route path="*" element={<Page404 />} />
    </Route>,
  ),
);
