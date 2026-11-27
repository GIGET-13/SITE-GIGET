import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getApiErrorMessage } from "@/utils/api-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Plus, Minus, Upload } from "lucide-react";
import { useState, useEffect } from "react";
import axios from "axios";
import { AvatarPreview } from "./components/AvatarPreview";
import { toast } from "@/components/toast";
import {
  normalizeUsernameForRole,
  TEMP_USERNAME_PREFIX,
  VIAEDOMO_ONLY_ROLE,
} from "@/config/roles";

export const AddEditUser = ({ isOpen, onClose, user, onSuccess }) => {
  const [formData, setFormData] = useState({
    username: "",
    emails: [""],
    password: "",
    role: "",
    initiale: "",
    aliases: [""],
    image: null,
  });
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState("");
  const [imagePreview, setImagePreview] = useState("");

  useEffect(() => {
    if (user) {
      setFormData({
        username: normalizeUsernameForRole(user.role, user.username || ""),
        emails: user.emails || [""],
        role: user.role || "",
        initiale: user.initiale || "",
        aliases: user.aliases || [""],
        password: "",
        image: null,
      });

      // Utiliser imageBase64 au lieu de construire l'URL
      if (user.imageBase64) {
        setAvatarPreview(user.imageBase64);
        setImagePreview(user.imageBase64);
      } else {
        setAvatarPreview("");
        setImagePreview("");
      }
    } else {
      setFormData({
        username: "",
        emails: [""],
        password: "",
        role: "",
        initiale: "",
        aliases: [""],
        image: null,
      });
      setAvatarPreview("");
      setImagePreview("");
    }
  }, [user, isOpen]);

  const handleChange = (name, value) => {
    setFormData((prev) => {
      const next = { ...prev, [name]: value };

      if (name === "role") {
        if (value === VIAEDOMO_ONLY_ROLE) {
          next.username = normalizeUsernameForRole(value, prev.username);
        } else if (
          prev.role === VIAEDOMO_ONLY_ROLE &&
          prev.username === TEMP_USERNAME_PREFIX
        ) {
          next.username = "";
        }
      }

      if (name === "username" && prev.role === VIAEDOMO_ONLY_ROLE) {
        next.username = normalizeUsernameForRole(prev.role, value);
      }

      return next;
    });
    setErrors((prev) => ({ ...prev, [name]: null }));
  };

  const handleArrayChange = (field, index, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: prev[field].map((item, i) => (i === index ? value : item)),
    }));
  };

  const addArrayField = (field) => {
    setFormData((prev) => ({
      ...prev,
      [field]: [...prev[field], ""],
    }));
  };

  const removeArrayField = (field, index) => {
    if (formData[field].length > 1) {
      setFormData((prev) => ({
        ...prev,
        [field]: prev[field].filter((_, i) => i !== index),
      }));
    }
  };

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setAvatarPreview(reader.result);
        setImagePreview(reader.result);
      };
      reader.readAsDataURL(file);
      handleChange("image", file);
    }
  };

  const getInitials = () => {
    const username = formData.username || "";
    const initiale = formData.initiale || "";

    if (initiale) return initiale;

    const words = username.split(" ");
    if (words.length >= 2) {
      return (
        words[0].charAt(0).toUpperCase() + words[1].charAt(0).toUpperCase()
      );
    }
    return username.charAt(0).toUpperCase() || "U";
  };

  const validateForm = () => {
    const newErrors = {};

    // Validation de base
    if (!formData.role) newErrors.role = "Le rôle est requis";
    if (!formData.username)
      newErrors.username = "Le nom d'utilisateur est requis";
    if (
      formData.role === VIAEDOMO_ONLY_ROLE &&
      !formData.username.toUpperCase().startsWith(TEMP_USERNAME_PREFIX)
    ) {
      newErrors.username = `Le nom d'utilisateur doit commencer par ${TEMP_USERNAME_PREFIX}`;
    }
    if (!user && !formData.password)
      newErrors.password = "Le mot de passe est requis";

    // Au moins un email requis
    const validEmails = formData.emails.filter((email) => email.trim() !== "");
    if (validEmails.length === 0) {
      newErrors.emails = "Au moins une adresse email est requise";
    }

    // Validation conditionnelle selon le rôle
    if (formData.role === "Consultant") {
      if (!formData.initiale) {
        newErrors.initiale = "Les initiales sont requises pour un consultant";
      }
    }

    if (formData.role === "Adhérent") {
      const validAliases = formData.aliases.filter(
        (alias) => alias.trim() !== "",
      );
      if (validAliases.length === 0) {
        newErrors.aliases = "Au moins un alias est requis pour ce rôle";
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!validateForm()) return;

    setIsSubmitting(true);
    const formDataToSend = new FormData();

    Object.entries(formData).forEach(([key, value]) => {
      if (value !== null && value !== "") {
        if (Array.isArray(value)) {
          const filteredArray = value.filter((item) => item.trim() !== "");
          if (filteredArray.length > 0) {
            // Envoyer le tableau comme une chaîne JSON
            formDataToSend.append(key, JSON.stringify(filteredArray));
          }
        } else if (key === "image" && value instanceof File) {
          formDataToSend.append("image", value);
        } else {
          formDataToSend.append(key, value);
        }
      }
    });

    try {
      const url = user
        ? `https://giget.fr/api/users/${user._id}`
        : "https://giget.fr/api/auth/register";

      const response = await axios({
        method: user ? "put" : "post",
        url,
        data: formDataToSend,
        headers: { "Content-Type": "multipart/form-data" },
      });
      console.log(response);
      if (response.data && response.data.user) {
        onSuccess(response.data.user);

        // Toast de succès
        toast.success(user ? "Utilisateur modifié !" : "Utilisateur créé !", {
          description: user
            ? `${response.data.user.username} a été mis à jour avec succès.`
            : `${response.data.user.username} a été créé avec succès.`,
        });

        onClose();
      } else {
        throw new Error("Réponse invalide du serveur");
      }
    } catch (error) {
      console.error("Erreur lors de la sauvegarde:", error);

      let errorMessage = "Une erreur est survenue";

      if (user) {
        errorMessage = "Erreur lors de la mise à jour de l'utilisateur";
      } else {
        errorMessage = "Erreur lors de la création de l'utilisateur";
      }

      const apiMessage = getApiErrorMessage(error);
      if (apiMessage) {
        errorMessage += ` : ${apiMessage}`;
      } else if (error.message) {
        errorMessage += ` : ${error.message}`;
      }

      // Toast d'erreur
      toast.error(user ? "Échec de la modification" : "Échec de la création", {
        description: errorMessage,
      });

      setErrors((prev) => ({
        ...prev,
        submit: errorMessage,
      }));
    } finally {
      setIsSubmitting(false);
    }
  };

  const shouldShowInitiales = formData.role === "Consultant";
  const shouldShowAliases =
    formData.role === "Adhérent" || formData.role === "Prestataire";

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md mx-auto max-h-[90vh] overflow-y-auto bg-white">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold text-gray-800">
            {user ? "Modifier l'utilisateur" : "Nouvel utilisateur"}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Avatar Section */}
          <div className="flex flex-col items-center space-y-4">
            <AvatarPreview
              trigger={
                <div className="cursor-pointer hover:opacity-80 transition-opacity">
                  <Avatar className="w-24 h-24 border-4 border-blue-100">
                    <AvatarImage src={avatarPreview} alt="Avatar" />
                    <AvatarFallback className="bg-blue-500 text-white text-lg font-semibold">
                      {getInitials()}
                    </AvatarFallback>
                  </Avatar>
                </div>
              }
              imageSrc={avatarPreview}
              fallbackInitial={getInitials()}
              side="bottom"
            />

            <div className="flex items-center">
              <input
                type="file"
                accept="image/*"
                onChange={handleImageChange}
                className="hidden"
                id="avatar-upload"
              />
              <Label
                htmlFor="avatar-upload"
                className="cursor-pointer flex items-center space-x-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
              >
                <Upload className="w-4 h-4" />
                <span>Changer la photo</span>
              </Label>
            </div>
          </div>

          {/* Role */}
          <div className="space-y-2">
            <Label htmlFor="role" className="text-sm font-medium text-gray-700">
              Rôle *
            </Label>
            <Select
              value={formData.role}
              onValueChange={(value) => handleChange("role", value)}
            >
              <SelectTrigger className="w-full border-gray-300 focus:border-blue-500 focus:ring-blue-500">
                <SelectValue placeholder="Sélectionner un rôle" />
              </SelectTrigger>
              <SelectContent>
                {[
                  "Administrateur",
                  "Consultant",
                  "Adhérent",
                  "Prestataire",
                  "Sous-Prestataire",
                  "Plomberie",
                  "Plomberie-Magasinier",
                  "Plomberie-Invité",
                  VIAEDOMO_ONLY_ROLE,
                ].map((role) => (
                  <SelectItem key={role} value={role}>
                    {role}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.role && (
              <p className="text-sm text-red-500">{errors.role}</p>
            )}
          </div>

          {/* Username */}
          <div className="space-y-2">
            <Label
              htmlFor="username"
              className="text-sm font-medium text-gray-700"
            >
              Nom d'utilisateur *
            </Label>
            <Input
              id="username"
              value={formData.username}
              onChange={(e) => handleChange("username", e.target.value)}
              placeholder={
                formData.role === VIAEDOMO_ONLY_ROLE
                  ? "TEMP-ERILIA-ANTIBES"
                  : undefined
              }
              className="border-gray-300 focus:border-blue-500 focus:ring-blue-500 selection:bg-blue-200"
              required
            />
            {formData.role === VIAEDOMO_ONLY_ROLE && (
              <p className="text-xs text-gray-500">
                Préfixe imposé : <span className="font-semibold">{TEMP_USERNAME_PREFIX}</span>
              </p>
            )}
            {errors.username && (
              <p className="text-sm text-red-500">{errors.username}</p>
            )}
          </div>

          {/* Password */}
          <div className="space-y-2">
            <Label
              htmlFor="password"
              className="text-sm font-medium text-gray-700"
            >
              {user ? "Nouveau mot de passe (optionnel)" : "Mot de passe *"}
            </Label>
            <Input
              id="password"
              type="password"
              value={formData.password}
              onChange={(e) => handleChange("password", e.target.value)}
              className="border-gray-300 focus:border-blue-500 focus:ring-blue-500 selection:bg-blue-200"
              required={!user}
            />
          </div>

          {/* Initiales - seulement pour Consultant */}
          {shouldShowInitiales && (
            <div className="space-y-2">
              <Label
                htmlFor="initiale"
                className="text-sm font-medium text-gray-700"
              >
                Initiales (2-3 caractères) *
              </Label>
              <Input
                id="initiale"
                value={formData.initiale}
                onChange={(e) =>
                  handleChange("initiale", e.target.value.toUpperCase())
                }
                minLength={2}
                maxLength={3}
                className="border-gray-300 focus:border-blue-500 focus:ring-blue-500 selection:bg-blue-200"
              />
              {errors.initiale && (
                <p className="text-sm text-red-500">{errors.initiale}</p>
              )}
            </div>
          )}

          {/* Emails */}
          <div className="space-y-2">
            <Label className="text-sm font-medium text-gray-700">
              Emails *
            </Label>
            {formData.emails.map((email, index) => (
              <div key={index} className="flex items-center space-x-2">
                <Input
                  type="email"
                  value={email}
                  onChange={(e) =>
                    handleArrayChange("emails", index, e.target.value)
                  }
                  placeholder="email@exemple.com"
                  className="flex-1 border-gray-300 focus:border-blue-500 focus:ring-blue-500 selection:bg-blue-200"
                />
                <Button
                  type="button"
                  onClick={() => addArrayField("emails")}
                  size="sm"
                  className="bg-green-500 hover:bg-green-600 text-white p-2"
                >
                  <Plus className="w-4 h-4" />
                </Button>
                {formData.emails.length > 1 && (
                  <Button
                    type="button"
                    onClick={() => removeArrayField("emails", index)}
                    size="sm"
                    className="bg-red-500 hover:bg-red-600 text-white p-2"
                  >
                    <Minus className="w-4 h-4" />
                  </Button>
                )}
              </div>
            ))}
            {errors.emails && (
              <p className="text-sm text-red-500">{errors.emails}</p>
            )}
          </div>

          {/* Aliases - seulement pour Adhérent et Prestataire */}
          {shouldShowAliases && (
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">
                Aliases *
              </Label>
              {formData.aliases.map((alias, index) => (
                <div key={index} className="flex items-center space-x-2">
                  <Input
                    value={alias}
                    onChange={(e) =>
                      handleArrayChange("aliases", index, e.target.value)
                    }
                    placeholder="Alias"
                    className="flex-1 border-gray-300 focus:border-blue-500 focus:ring-blue-500 selection:bg-blue-200"
                  />
                  <Button
                    type="button"
                    onClick={() => addArrayField("aliases")}
                    size="sm"
                    className="bg-green-500 hover:bg-green-600 text-white p-2"
                  >
                    <Plus className="w-4 h-4" />
                  </Button>
                  {formData.aliases.length > 1 && (
                    <Button
                      type="button"
                      onClick={() => removeArrayField("aliases", index)}
                      size="sm"
                      className="bg-red-500 hover:bg-red-600 text-white p-2"
                    >
                      <Minus className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              ))}
              {errors.aliases && (
                <p className="text-sm text-red-500">{errors.aliases}</p>
              )}
            </div>
          )}

          {errors.submit && (
            <p className="text-sm text-red-500 mt-2">{errors.submit}</p>
          )}

          {/* Action Buttons */}
          <div className="flex space-x-3 pt-4">
            <Button
              type="button"
              onClick={onClose}
              className="flex-1 bg-gray-200 text-gray-800 hover:bg-gray-300 border border-gray-300"
            >
              Annuler
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 bg-blue-600 text-white hover:bg-blue-700"
            >
              {isSubmitting ? "Chargement..." : user ? "Modifier" : "Créer"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};
