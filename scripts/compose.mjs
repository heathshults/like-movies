// Runs `docker compose up`, then prints a clean summary of each service's published
// ports at the end — the build/pull logs from `up` are noisy and scroll the real
// URLs out of the visible terminal buffer.
import { spawnSync } from "node:child_process";

const upResult = spawnSync(
  "docker",
  ["compose", "up", "-d", "--build", "--remove-orphans"],
  { stdio: "inherit" },
);

if (upResult.status !== 0) {
  process.exit(upResult.status ?? 1);
}

const psResult = spawnSync("docker", ["compose", "ps", "--format", "json"], {
  encoding: "utf8",
});

const services = psResult.stdout
  .trim()
  .split("\n")
  .filter(Boolean)
  .map((line) => JSON.parse(line));

console.log("\n✅ Docker Compose services ready:\n");
for (const service of services) {
  // Only the reverse proxy terminates TLS; every other published port is plain HTTP.
  const scheme = service.Service === "reverse-proxy" ? "https" : "http";
  const ports = [
    ...new Set(
      (service.Publishers ?? [])
        .filter((p) => p.PublishedPort)
        .map((p) => `${scheme}://localhost:${p.PublishedPort}`),
    ),
  ];
  const label = ports.length ? ports.join(", ") : "(no published ports)";
  console.log(`  ${service.Service.padEnd(16)} ${label}`);
}
console.log("");
