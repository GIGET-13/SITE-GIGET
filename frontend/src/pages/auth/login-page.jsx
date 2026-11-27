import { useEffect, useState } from "react";
import LoginForm from "@/components/forms/auth/login/login-form";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { decrypt } from "@/utils/crypto";
import logo from "/GIGET_LOGO.png";

export const LoginPage = () => {
  const [formData, setFormData] = useState(() => {
    const rememberedUsername = localStorage.getItem("rememberedUsername") || "";
    const rememberedPassword = localStorage.getItem("rememberedPassword");
    const rememberMe = localStorage.getItem("rememberMe") === "true";

    return {
      username: rememberedUsername,
      password: rememberedPassword ? decrypt(rememberedPassword) : "",
      rememberMe,
    };
  });

  // Écran de choix d'espace (SSO) : l'état vit ici pour que la page puisse
  // masquer son logo pendant la sélection et le rétablir dès que l'utilisateur
  // revient sur le formulaire de connexion.
  const [destinationChoice, setDestinationChoice] = useState(null);
  const isChoosingPortal = Boolean(destinationChoice?.sessionPayload);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-login-page", "true");
    root.classList.remove("dark");
    root.classList.add("light");

    return () => {
      root.removeAttribute("data-login-page");
    };
  }, []);

  useEffect(() => {
    const card = document.getElementById("login-card");
    if (card) {
      card.classList.add("opacity-0");
      setTimeout(() => {
        card.classList.remove("opacity-0");
        card.classList.add("transition-opacity", "duration-700", "opacity-100");
      }, 100);
    }
  }, []);

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 h-screen w-full bg-white text-black">
      <div className="hidden md:block bg-cover bg-center bg-[url('/LOGIN_BACKGROUND.avif')]" />
      <div className="flex items-center justify-center px-4 bg-cover bg-center md:bg-none bg-[url('/LOGIN_BACKGROUND.avif')]">
        <Card
          id="login-card"
          className="w-full max-w-md shadow-2xl rounded-2xl bg-white/95 transform transition-all duration-500"
        >
          {/* Pendant le choix d'espace (SSO), seuls les logos des espaces
              doivent rester visibles : le logo du formulaire est masqué ici, et
              réapparaît dès que l'on revient sur le formulaire de connexion. */}
          {!isChoosingPortal && (
            <CardHeader>
              <img src={logo} alt="Logo Giget" className="h-16 w-auto mx-auto" />
            </CardHeader>
          )}
          <CardContent>
            <LoginForm
              formData={formData}
              onChange={handleChange}
              destinationChoice={destinationChoice}
              setDestinationChoice={setDestinationChoice}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
