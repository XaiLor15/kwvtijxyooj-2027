import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOCKS = {
  "@/integrations/supabase/client": "tests/mocks/supabase.ts",
  sonner: "tests/mocks/sonner.ts",
};

function withExtension(base) {
  for (const ext of ["", ".ts", "/index.ts"]) {
    if (existsSync(base + ext) && (ext || /\.[cm]?[jt]s$/.test(base))) return base + ext;
  }
  return null;
}

export async function resolve(specifier, context, next) {
  if (MOCKS[specifier])
    return { url: pathToFileURL(path.join(root, MOCKS[specifier])).href, shortCircuit: true };
  if (specifier.startsWith("@/")) {
    const file = withExtension(path.join(root, "src", specifier.slice(2)));
    if (!file) throw new Error(`Cannot resolve ${specifier} (only .ts modules can be unit-tested)`);
    return { url: pathToFileURL(file).href, shortCircuit: true };
  }
  if (specifier.startsWith(".") && context.parentURL?.startsWith("file:")) {
    const base = path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier);
    const file = withExtension(base);
    if (file) return { url: pathToFileURL(file).href, shortCircuit: true };
  }
  return next(specifier, context);
}
