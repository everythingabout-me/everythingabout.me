// The public documentation site for "how do I get my data out of app X".
//
// It is a separate Astro build rather than a second Vite entry because every page is an
// SEO/GEO property: the content must exist in the served HTML, with no JavaScript needed to
// see it. Astro's default — static HTML, zero client JS — is the requirement, not a
// preference. Output is merged into web/dist by the Makefile and served by the same Go
// process at /apps/, so one origin, one sitemap, one deploy.
import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://everythingabout.me",
  // Canonical URLs end in "/" (build.format "directory" emits apps/<slug>/index.html); the Go
  // server redirects /apps/<slug> to the slash form so only one URL is ever indexed.
  trailingSlash: "always",
  build: {
    format: "directory",
    // Keep the marketing assets under the one prefix the server owns, so a single
    // Cache-Control rule covers them and they cannot collide with the app's /assets/.
    assets: "apps/_astro",
  },
  devToolbar: { enabled: false },
});
