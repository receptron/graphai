import { builtinModules } from "node:module";
import ts from "typescript";

export type Manifest = {
  name?: string;
  private?: boolean;
  dependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
};

// UMD bundles name these in define([...]); they are not packages.
const AMD_KEYWORDS = ["exports", "module", "require"];

const toPackageName = (specifier: string): string =>
  specifier
    .split("/")
    .slice(0, specifier.startsWith("@") ? 2 : 1)
    .join("/");

const isExternal = (specifier: string): boolean =>
  !specifier.startsWith(".") && !specifier.startsWith("node:") && !builtinModules.includes(specifier) && !AMD_KEYWORDS.includes(specifier);

export const undeclaredImports = (source: string, manifest: Manifest, providedByApplication: readonly string[] = []): string[] => {
  const declared = new Set([
    ...Object.keys(manifest.dependencies ?? {}),
    ...Object.keys(manifest.peerDependencies ?? {}),
    ...providedByApplication,
    manifest.name ?? "",
  ]);
  const imported = ts
    .preProcessFile(source, true, true)
    .importedFiles.map(({ fileName }) => fileName)
    .filter(isExternal)
    .map(toPackageName);
  return [...new Set(imported)].filter((name) => !declared.has(name));
};
