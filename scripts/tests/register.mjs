// Lets `node --test` load the app's TypeScript: resolves "@/…" to src/ and
// extension-less relative imports to .ts / .tsx.
import { registerHooks } from "node:module";
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const SRC = path.resolve(fileURLToPath(import.meta.url), "../../../src");

registerHooks({
  resolve(specifier, context, next) {
    let spec = specifier;
    if (spec.startsWith("@/")) spec = pathToFileURL(path.join(SRC, spec.slice(2))).href;
    if (/^next\/(cache|server|headers)$/.test(spec)) spec += ".js"; // Next adds the extension itself; plain node does not
    const isPath = spec.startsWith(".") || spec.startsWith("file:");
    if (isPath && !path.extname(spec)) {
      const base = spec.startsWith("file:") ? fileURLToPath(spec) : path.resolve(path.dirname(fileURLToPath(context.parentURL)), spec);
      for (const ext of [".ts", ".tsx", "/index.ts"]) if (existsSync(base + ext)) return next(pathToFileURL(base + ext).href, context);
    }
    return next(spec, context);
  },
});
