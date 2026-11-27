import mongoose from "mongoose";
import { EmailsModel } from "#shared/models/email.model";

export async function getEmailById(emailId) {
  if (!mongoose.Types.ObjectId.isValid(emailId)) {
    return {
      error: {
        status: 400,
        body: {
          success: false,
          message: "ID invalide",
        },
      },
    };
  }

  const email = await EmailsModel.findById(emailId).populate("adherent_id", "username");

  if (!email) {
    return {
      error: {
        status: 404,
        body: {
          success: false,
          message: "Email non trouvé",
        },
      },
    };
  }

  return { email };
}
