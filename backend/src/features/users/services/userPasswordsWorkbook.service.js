import fs from "node:fs/promises";
import path from "node:path";
import ExcelJS from "exceljs";
import { config } from "#config/env/env.config";

function getWorkbookFilePath() {
  const configuredPath = config.users.passwordsWorkbookPath;
  if (!configuredPath) {
    throw new Error(
      "USERS_PASSWORDS_XLSX_PATH is not configured (empty). " +
        "Set it explicitly in the environment before managing password workbooks.",
    );
  }
  return configuredPath;
}

async function ensureWorkbookExists() {
  const workbookFilePath = getWorkbookFilePath();

  try {
    await fs.access(workbookFilePath);
    return;
  } catch {}

  await fs.mkdir(path.dirname(workbookFilePath), { recursive: true });

  const workbook = new ExcelJS.Workbook();
  workbook.addWorksheet("Utilisateurs");
  await workbook.xlsx.writeFile(workbookFilePath);
}

async function loadWorkbook({ createIfMissing = false } = {}) {
  if (createIfMissing) {
    await ensureWorkbookExists();
  }

  const workbook = new ExcelJS.Workbook();

  try {
    await workbook.xlsx.readFile(getWorkbookFilePath());
  } catch (error) {
    if (error?.code === "ENOENT") {
      return null;
    }

    throw error;
  }

  return workbook;
}

function getWorksheet(workbook) {
  return workbook.getWorksheet(1) || workbook.addWorksheet("Utilisateurs");
}

export async function appendUserCredentialsToWorkbook({ userId, username, password, role }) {
  const workbook = await loadWorkbook({ createIfMissing: true });
  const worksheet = getWorksheet(workbook);

  let rowNumber = 1;
  let emptyRowFound = false;

  worksheet.eachRow((row, index) => {
    if (
      !emptyRowFound &&
      !row.getCell("A").value &&
      !row.getCell("B").value &&
      !row.getCell("C").value &&
      !row.getCell("D").value
    ) {
      rowNumber = index;
      emptyRowFound = true;
    }
  });

  if (!emptyRowFound) {
    rowNumber = worksheet.rowCount + 1;
  }

  const row = worksheet.getRow(rowNumber);
  row.getCell("A").value = userId;
  row.getCell("B").value = username;
  row.getCell("C").value = password;
  row.getCell("D").value = role;

  await workbook.xlsx.writeFile(getWorkbookFilePath());
}

export async function updateUserCredentialsInWorkbook(userId, updates = {}) {
  const workbook = await loadWorkbook();

  if (!workbook) {
    return false;
  }

  const worksheet = getWorksheet(workbook);
  let rowFound = false;

  worksheet.eachRow((row) => {
    if (row.getCell("A").value && row.getCell("A").value.toString() === userId) {
      if (updates.username) {
        row.getCell("B").value = updates.username;
      }

      if (updates.password) {
        row.getCell("C").value = updates.password;
      }

      if (updates.role) {
        row.getCell("D").value = updates.role;
      }

      rowFound = true;
    }
  });

  if (!rowFound) {
    throw new Error("Utilisateur non trouvé dans le fichier des mots de passe");
  }

  await workbook.xlsx.writeFile(getWorkbookFilePath());
  return true;
}

export async function deleteUserCredentialsFromWorkbook(userId) {
  const workbook = await loadWorkbook();

  if (!workbook) {
    return false;
  }

  const worksheet = getWorksheet(workbook);
  let rowNumberToDelete = null;

  worksheet.eachRow((row, rowNumber) => {
    if (row.getCell("A").value && row.getCell("A").value.toString() === userId) {
      rowNumberToDelete = rowNumber;
    }
  });

  if (!rowNumberToDelete) {
    return false;
  }

  worksheet.spliceRows(rowNumberToDelete, 1);
  await workbook.xlsx.writeFile(getWorkbookFilePath());
  return true;
}
