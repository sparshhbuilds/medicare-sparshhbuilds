import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const frontend = fileURLToPath(new URL("../frontend/", import.meta.url));
const output = fileURLToPath(new URL("../dist/", import.meta.url));
if (!existsSync(new URL("../dist/index.html", import.meta.url))) {
  console.log("Building the frontend for the first launch…");
  const { build } = await import("vite");
  await build({ root: frontend, build: { outDir: output, emptyOutDir: true } });
}
