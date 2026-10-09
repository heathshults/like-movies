// Finds the first free port starting at DEV_PORT (default 9999) and runs `next dev` on it,
// since `next dev -p <port>` refuses to auto-retry once a port is passed explicitly.
import { createServer } from "node:net";
import { spawn } from "node:child_process";

const BASE_PORT = Number(process.env.DEV_PORT) || 9999;
const MAX_ATTEMPTS = 20;

function isPortFree(port) {
  return new Promise((resolve) => {
    const server = createServer();
    server.once("error", () => resolve(false));
    server.once("listening", () => server.close(() => resolve(true)));
    server.listen(port, "0.0.0.0");
  });
}

async function findFreePort(startPort) {
  for (let port = startPort; port < startPort + MAX_ATTEMPTS; port++) {
    if (await isPortFree(port)) return port;
  }
  throw new Error(
    `No free port found in range ${startPort}-${startPort + MAX_ATTEMPTS - 1}`,
  );
}

const port = await findFreePort(BASE_PORT);
if (port !== BASE_PORT) {
  console.log(`Port ${BASE_PORT} is in use, using ${port} instead.`);
}

const next = spawn("next", ["dev", "-p", String(port)], {
  stdio: "inherit",
  shell: process.platform === "win32",
});

next.on("exit", (code) => {
  process.exit(code ?? 0);
});
