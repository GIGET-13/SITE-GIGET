import { createUser } from "./createUser.service.js";

export async function provisionUserFromRegistration(data, file) {
  return createUser(data, file);
}
