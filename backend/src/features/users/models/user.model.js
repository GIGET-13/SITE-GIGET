import bcrypt from "bcryptjs";
import { Schema, model } from "mongoose";
import {
  GIGET_USER_ROLES,
  VIAEDOMO_ONLY_ROLE,
  VIAEDOMO_ONLY_USERNAME_PREFIX,
  isValidUsernameForRole,
} from "../config/portal-access.config.js";

const usersSchema = new Schema(
  {
    username: {
      type: String,
      required: [true, "Le nom d'utilisateur est obligatoire"],
      unique: true,
      minlength: [3, "Le nom d'utilisateur doit contenir au moins 3 caractères"],
      maxlength: [70, "Le nom d'utilisateur ne doit pas dépasser 70 caractères"],
      validate: {
        validator: (value) => /^[^\s]+$/.test(value),
        message:
          "Le nom de l'utilisateur ne doit pas contenir d'espaces. Utilisez '-' ou '_' à la place.",
      },
    },
    emails: [
      {
        type: String,
        required: [true, "L'adresse email est obligatoire"],
        minlength: [5, "L'adresse email doit contenir au moins 5 caractères"],
        maxlength: [50, "L'adresse email ne doit pas dépasser 50 caractères"],
        validate: {
          validator: (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
          message: (props) => `${props.value} n'est pas une adresse email valide`,
        },
      },
    ],
    password: {
      type: String,
      required: [true, "Le mot de passe est obligatoire"],
      minlength: [8, "Le mot de passe doit contenir au moins 8 caractères"],
      maxlength: [100, "Le mot de passe ne doit pas dépasser 100 caractères"],
    },
    role: {
      type: String,
      required: [true, "Le rôle est obligatoire"],
      enum: {
        values: GIGET_USER_ROLES,
        message: "Le rôle '{VALUE}' n'est pas valide",
      },
    },
    image: {
      type: String,
      default: "default.png",
      validate: {
        validator: (value) => /\.(jpg|jpeg|png|gif|svg)$/.test(value),
        message: "L'image doit être un fichier de type JPG ou PNG",
      },
    },
    initiale: {
      type: String,
      minlength: [1, "L'initiale doit contenir au moins 1 caractère"],
      maxlength: [3, "L'initiale ne doit pas dépasser 3 caractères"],
      validate: {
        validator: (value) => /^[A-Z]{1,3}$/.test(value),
        message: "Les initiales doivent être en majuscules, sans espace (ex: 'JD')",
      },
    },
    aliases: [
      {
        type: String,
        minlength: [1, "L'alias doit contenir au moins 1 caractère"],
        maxlength: [100, "L'alias ne doit pas dépasser 100 caractères"],
      },
    ],
    termsAccepted: {
      ip: {
        type: String,
        required: false,
      },
      date: {
        type: String,
        required: false,
      },
      time: {
        type: String,
        required: false,
      },
    },
  },
  { timestamps: true },
);

usersSchema.pre("validate", function userPreValidate(next) {
  if (!isValidUsernameForRole(this.role, this.username)) {
    this.invalidate(
      "username",
      `Les comptes ${VIAEDOMO_ONLY_ROLE} doivent commencer par ${VIAEDOMO_ONLY_USERNAME_PREFIX}`,
    );
  }

  next();
});

usersSchema.pre("save", async function userPreSave(next) {
  if (!this.isModified("password")) {
    return next();
  }

  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

export const UserModel = model("User", usersSchema);
