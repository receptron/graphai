import test from "node:test";
import assert from "node:assert";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { undeclaredImports, type Manifest } from "../src/declaredDependencies";

const repoRoot = path.resolve(__dirname, "..");
const NOT_PUBLISHED = ["packages/samples", "llm_agents/playground"];
const STANDALONE = ["packages/agentdoc", "packages/cli"];

// An application that uses agents already has graphai. Standalone packages have no such application.
const providedByApplication = (directory: string): string[] => (STANDALONE.includes(directory) ? [] : ["graphai"]);

const readManifest = (directory: string): Manifest => JSON.parse(readFileSync(path.join(repoRoot, directory, "package.json"), "utf8"));

const publishedPackages = (): string[] =>
  execFileSync("git", ["ls-files", "*/package.json"], { cwd: repoRoot, encoding: "utf8" })
    .split("\n")
    .filter((file) => file !== "")
    .map((file) => path.posix.dirname(file))
    .filter((directory) => !NOT_PUBLISHED.includes(directory) && !readManifest(directory).private && existsSync(path.join(repoRoot, directory, "src")));

const builtFiles = (directory: string): string[] => {
  const lib = path.join(repoRoot, directory, "lib");
  assert.ok(existsSync(lib), `${directory} is not built; run yarn build first`);
  return readdirSync(lib, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".js"))
    .map((file) => path.join(lib, file));
};

test("every package declares what its build imports", () => {
  const packages = publishedPackages();
  assert.ok(packages.length > 0);
  const missing = packages.flatMap((directory) => {
    const manifest = readManifest(directory);
    const names = builtFiles(directory).flatMap((file) => undeclaredImports(readFileSync(file, "utf8"), manifest, providedByApplication(directory)));
    return [...new Set(names)].map((name) => `${directory}: ${name}`);
  });
  assert.deepStrictEqual(missing, []);
});

test("undeclared packages are reported once, by package name", () => {
  const source = 'const a = require("axios"); const b = require("axios/lib/x"); const c = require("@scope/pkg/lib/y");';
  assert.deepStrictEqual(undeclaredImports(source, {}), ["axios", "@scope/pkg"]);
});

test("declared, built-in, relative and application-provided modules are not reported", () => {
  const source = 'require("axios"); require("vue"); require("fs"); require("fs/promises"); require("node:path"); require("./x"); require("graphai/lib/y");';
  assert.deepStrictEqual(undeclaredImports(source, { dependencies: { axios: "^1" }, peerDependencies: { vue: "^3" } }, ["graphai"]), []);
  assert.deepStrictEqual(undeclaredImports('require("graphai")', {}), ["graphai"]);
});

test("a module name inside a string or a comment is not an import", () => {
  assert.deepStrictEqual(undeclaredImports('// require("axios")\nconst text = "from \\"openai\\"";', {}), []);
});

test("a UMD bundle reports its packages but not the AMD keywords", () => {
  const source = '(function (g, f) { typeof define === "function" ? define(["exports", "axios"], f) : f(exports, require("axios")); })(this, function () {});';
  assert.deepStrictEqual(undeclaredImports(source, {}), ["axios"]);
});
