import { defineConfig } from 'vite';

// Relative asset paths so the build works on GitHub Pages project sites
// (https://<user>.github.io/<repo>/) as well as on a custom domain.
export default defineConfig({
  base: './',
});
