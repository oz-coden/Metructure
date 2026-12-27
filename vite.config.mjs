import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: "simpludify",
              test: /node_modules[/\\]@simpludify[/\\]/,
              includeDependenciesRecursively: false,
            },
          ],
        },
      },
    },
  },
});
