import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts", "src/legacy.ts"],
  format: ["esm", "cjs"],
  dts: true,
  clean: true,
  sourcemap: true,
  target: "es2022",
  treeshake: true,
  external: ["@wisp/core"],
});
