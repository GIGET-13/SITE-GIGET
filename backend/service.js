import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Service } from "node-windows";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendRoot = __dirname;
const appScript = path.join(backendRoot, "src", "app.js");
const configuredExecPath = String(process.env.SERVICE_NODE_EXECUTABLE || "").trim();
const candidateExecPaths = [
  configuredExecPath,
  "C:\\Program Files\\nodejs\\node.exe",
  "C:\\Program Files\\Volta\\node.exe",
].filter(Boolean);

const serviceExecPath =
  candidateExecPaths.find((candidatePath) => fs.existsSync(candidatePath)) || process.execPath;

const svc = new Service({
  name: "[API]_giget.fr_backend-2",
  description: "Backend Express de transition pour giget.fr en service Windows",
  execPath: serviceExecPath,
  script: appScript,
  nodeOptions: ["--env-file=.env.prod"],
  env: [
    { name: "NODE_ENV", value: "production" },
    { name: "APP_ENV", value: "prod" },
    { name: "DOTENV_FILE", value: ".env.prod" },
  ],
  wait: 1,
  grow: 0.25,
  maxRetries: 100,
  maxRestarts: 100,
  logpath: path.join(backendRoot, "logs"),
  logmode: "rotate",
  workingDirectory: backendRoot,
});

svc.on("alreadyinstalled", () => {
  console.log("Service already installed. Attempting to uninstall...");
  svc.uninstall();
});

svc.on("uninstall", () => {
  console.log("Previous installation removed. Installing again...");
  svc.install();
});

svc.on("install", () => {
  svc.start();
  console.log("Service installed and started");
});

svc.on("start", () => {
  console.log("Service started");
});

svc.on("stop", () => {
  console.log("Service stopped");
});

svc.on("error", (error) => {
  console.error("Service error:", error);
});

svc.install();
