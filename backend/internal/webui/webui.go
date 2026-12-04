// Package webui serves the built frontend, the public documentation subtree, and does the
// SPA fallback for React Router.
package webui

import (
	"net/http"
	"os"
	"path"
	"path/filepath"
	"strings"

	"everythingabout.me/backend/internal/httpx"
)

// docsPrefix is the one static subtree with directory semantics: the public app
// documentation built by site/ (Astro) and merged into dist/apps. It is a literal rather than
// a setting because the alternative — deciding from the filesystem whether a path is a page —
// would give /files/... directory-index behavior too, and the /files rule (a path below the
// first segment is a drive address, never a file on disk) is the one this handler exists to
// keep. A docs URL that was not built is a 404, never the SPA: serving index.html for it
// would hand a crawler an empty shell under a canonical URL.
const docsPrefix = "/apps"

// docsAssetsPrefix holds the hashed Astro assets. astro.config.mjs pins build.assets to this
// prefix so the app's own /assets/ stays untouched and one cache rule covers the docs build.
const docsAssetsPrefix = docsPrefix + "/_astro/"

// Public docs may be cached at the edge: the page is identical for every visitor, so edge
// traffic must not reach Go, while an hour of staleness on a reference page costs nothing.
// The SPA's index.html deliberately keeps no-cache, because a deploy has to take effect at
// once.
const docsHTMLCacheControl = "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400"

type Handler struct {
	root string
}

func New(dir string) http.Handler {
	absolute, err := filepath.Abs(dir)
	if err != nil {
		absolute = dir
	}
	return &Handler{root: absolute}
}

func (h *Handler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if strings.HasPrefix(r.URL.Path, "/api/") {
		httpx.WriteJSON(w, http.StatusNotFound, map[string]any{
			"ok":    false,
			"error": "no such API endpoint",
		})
		return
	}
	// Only GET and HEAD are accepted; other methods fall through to a 404
	if r.Method != http.MethodGet && r.Method != http.MethodHead {
		http.NotFound(w, r)
		return
	}

	clean := path.Clean("/" + r.URL.Path)
	full := filepath.Join(h.root, filepath.FromSlash(clean))
	relative, err := filepath.Rel(h.root, full)
	if err != nil || relative == ".." || strings.HasPrefix(relative, ".."+string(filepath.Separator)) {
		http.NotFound(w, r)
		return
	}

	if clean != "/" {
		if info, err := os.Stat(full); err == nil && !info.IsDir() {
			h.serveFile(w, r, clean, full)
			return
		}
		if isDocs(clean) {
			h.serveDocs(w, r, clean, full)
			return
		}
		// A missing top-level file with an extension is an asset and must 404 rather than
		// receiving index.html in place of a .js. Everything below a first segment is an
		// app address: /files/Photos/2024/a.jpg is a real file detail page and ends in
		// an extension, so the rule cannot be "contains a dot".
		if missingAsset(clean) {
			http.NotFound(w, r)
			return
		}
	}

	h.serveIndex(w, r)
}

func isDocs(clean string) bool {
	return clean == docsPrefix || strings.HasPrefix(clean, docsPrefix+"/")
}

func (h *Handler) serveFile(w http.ResponseWriter, r *http.Request, clean, full string) {
	switch {
	case strings.HasPrefix(clean, "/assets/"), strings.HasPrefix(clean, docsAssetsPrefix):
		w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
	case strings.HasSuffix(clean, ".md"):
		// The Markdown twin is the form an assistant reads. The system mime table is not
		// guaranteed to know .md, and text/plain would lose the "this is Markdown" signal.
		w.Header().Set("Content-Type", "text/markdown; charset=utf-8")
		w.Header().Set("Cache-Control", "no-cache")
	default:
		w.Header().Set("Cache-Control", "no-cache")
	}
	http.ServeFile(w, r, full)
}

// serveDocs resolves a documentation address to its directory index, and only there: the
// directory form is the canonical URL (the Astro build emits apps/<slug>/index.html), so the
// non-slash form redirects once instead of serving the same page under two addresses.
func (h *Handler) serveDocs(w http.ResponseWriter, r *http.Request, clean, full string) {
	info, err := os.Stat(full)
	if err != nil || !info.IsDir() {
		http.NotFound(w, r)
		return
	}
	if !strings.HasSuffix(r.URL.Path, "/") {
		redirect(w, r, clean+"/")
		return
	}
	index := filepath.Join(full, "index.html")
	if info, err := os.Stat(index); err != nil || info.IsDir() {
		http.NotFound(w, r)
		return
	}
	w.Header().Set("Cache-Control", docsHTMLCacheControl)
	http.ServeFile(w, r, index)
}

func redirect(w http.ResponseWriter, r *http.Request, target string) {
	u := *r.URL
	u.Path = target
	u.RawPath = ""
	http.Redirect(w, r, u.RequestURI(), http.StatusMovedPermanently)
}

// missingAsset reports paths that are assets by shape: one segment ending in an
// extension (/logo.svg, /missing.png), or anything under the build's /assets/ directory.
// A path with a first segment and anything after it is a drive address.
func missingAsset(clean string) bool {
	if strings.HasPrefix(clean, "/assets/") {
		return true
	}
	trimmed := strings.Trim(clean, "/")
	return !strings.Contains(trimmed, "/") && strings.Contains(path.Base(clean), ".")
}

func (h *Handler) serveIndex(w http.ResponseWriter, r *http.Request) {
	index := filepath.Join(h.root, "index.html")
	if info, err := os.Stat(index); err != nil || info.IsDir() {
		http.Error(w,
			"frontend is not built: run npm run build in web/, or npm run dev for Vite.",
			http.StatusServiceUnavailable)
		return
	}
	w.Header().Set("Cache-Control", "no-cache")
	http.ServeFile(w, r, index)
}
