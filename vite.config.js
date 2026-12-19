import { defineConfig } from 'vite';
import { ensureKenneyAssets } from './scripts/fetch-kenney.mjs';

// Relative asset paths so the build works on GitHub Pages project sites
// (https://<user>.github.io/<repo>/) as well as on a custom domain.
export default defineConfig({
  base: './',
  plugins: [{
    name: 'kenney-assets',
    // Fresh clones and CI builds have no public/kenney yet: pull the CC0
    // source kits from kenney.nl once before Vite starts bundling. Local
    // checkouts with the files in place skip the download.
    async buildStart() {
      await ensureKenneyAssets();
    },
  }],
});
