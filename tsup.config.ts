import { defineConfig } from "tsup";


export default defineConfig({
  entry: ["src/server.ts", "src/vercel.ts"],
  format: ["cjs"],
  target: "esnext",
  outDir: "dist",
  clean: true,
  bundle: true,
  splitting: false,
  sourcemap: true,
});
