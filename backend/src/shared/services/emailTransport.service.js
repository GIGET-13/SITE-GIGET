import nodemailer from "nodemailer";
import { config } from "#config/env/env.config";

export function createEmailTransporter() {
  return nodemailer.createTransport({
    host: config.smtp.host,
    port: config.smtp.port,
    auth: {
      user: config.smtp.user,
      pass: config.smtp.password,
    },
  });
}
