import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import "leaflet/dist/leaflet.css";
import { router } from "../src/app-router.jsx";
import { RouterProvider } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import AuthProvider from "react-auth-kit";
import createStore from "react-auth-kit/createStore";
import { ThemeProvider } from "../src/components/dark-mode/theme-provider";
import refresh from "../src/utils/refresh";
import { jwtDecode } from "jwt-decode";
import { refreshAuthToken } from "../src/utils/refresh";
import "./utils/api-auth-interceptor.js";
const enableStrictMode = import.meta.env.VITE_STRICT_MODE === "true";

const store = createStore({
  authName: "_auth",
  authType: "localStorage",
  cookieDomain: window.location.hostname,
  cookieSecure: false,
  cookiePath: "/",
  refresh: refresh,
  refreshTokenName: "_auth_refresh",
});

function updateAuthInLocalStorage(data) {
  try {
    // Simplification de la mise à jour des tokens
    localStorage.setItem("_auth", data.accessToken);
    localStorage.setItem("_auth_refresh", data.refreshToken);
    console.log("✅ Mise à jour directe effectuée");
    return;
  } catch (error) {
    console.error("❌ Erreur lors de la mise à jour des données:", error);
  }
}

function checkToken(token) {
  try {
    // Utilisation directe de jwtDecode sans parsing JSON
    const decoded = jwtDecode(token);
    const now = Math.floor(Date.now() / 1000);
    const remaining = decoded.exp - now;

    return {
      decoded,
      isValid: remaining > 0,
      secondsLeft: remaining,
      expiry: new Date(decoded.exp * 1000).toLocaleString("fr-FR"),
    };
  } catch (error) {
    console.error("❌ Erreur lors du décodage du token:", error);
    return { isValid: false, secondsLeft: 0 };
  }
}

function TokenRefreshMonitor() {
  useEffect(() => {
    let checkInterval;

    function setupTokenCheck() {
      if (checkInterval) clearInterval(checkInterval);

      checkInterval = setInterval(() => {
        try {
          const authToken = localStorage.getItem("_auth");
          const refreshToken = localStorage.getItem("_auth_refresh");

          if (!authToken || !refreshToken) return;

          const { secondsLeft, isValid, expiry } = checkToken(authToken);

          if (isValid && secondsLeft <= 15 && secondsLeft > 0) {
            console.log(
              `⚠️ Token expire dans ${secondsLeft} secondes (${expiry}) - Rafraîchissement en cours...`
            );

            refreshAuthToken(refreshToken)
              .then((newTokens) => {
                updateAuthInLocalStorage(newTokens);
                const { expiry: newExpiry } = checkToken(newTokens.accessToken);
                console.log(
                  "✅ Token rafraîchi avec succès, nouvelle expiration:",
                  newExpiry
                );
              })
              .catch((error) => {
                console.error(
                  "❌ Échec du rafraîchissement automatique:",
                  error
                );
              });
          }
        } catch (error) {
          console.error("❌ Erreur lors de la vérification du token:", error);
        }
      }, 5000);
    }

    setupTokenCheck();

    const handleStorageChange = (event) => {
      if (event.key === "_auth" || event.key === "_auth_refresh") {
        setupTokenCheck();
      }
    };

    window.addEventListener("storage", handleStorageChange);

    return () => {
      clearInterval(checkInterval);
      window.removeEventListener("storage", handleStorageChange);
    };
  }, []);

  return null;
}

const App = (
  <ThemeProvider defaultTheme="light" storageKey="vite-ui-theme">
    <AuthProvider store={store}>
      <TokenRefreshMonitor />
      <Toaster position="bottom-right" richColors expand={true} />
      <RouterProvider router={router} />
    </AuthProvider>
  </ThemeProvider>
);

createRoot(document.getElementById("root")).render(
  enableStrictMode ? <StrictMode>{App}</StrictMode> : App
);
