import { defineConfig } from "tsup";

export default defineConfig({
  entry: {
    main: "src/main/main.ts",
    preload: "src/main/preload.ts"
  },
  external: ["electron"],
  format: ["cjs"],
  outDir: "dist/main",
  target: "node20",
  platform: "node",
  sourcemap: true,
  clean: false,
  splitting: false
});
