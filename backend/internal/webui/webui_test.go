package webui

import (
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// A drive address is /files/<path>: real visual paths that usually carry an extension, so
// everything below the first segment gets the SPA fallback rather than the "missing asset" 404.
func TestSPAFallbackServesFileDetailPaths(t *testing.T) {
	root := t.TempDir()
	index := filepath.Join(root, "index.html")
	if err := os.WriteFile(index, []byte("<!doctype html>spa"), 0o644); err != nil {
		t.Fatalf("write index.html: %v", err)
	}

	cases := []struct {
		path   string
		status int
		body   string
	}{
		{path: "/", status: http.StatusOK, body: "<!doctype html>spa"},
		{path: "/files/Photos/2024/a.jpg", status: http.StatusOK, body: "<!doctype html>spa"},
		{path: "/files", status: http.StatusOK, body: "<!doctype html>spa"},
		{path: "/files/Photos/2024/a.jpg", status: http.StatusOK, body: "<!doctype html>spa"},
		{path: "/files/%E7%BE%BD%E6%AF%9B%E7%90%83/a.pdf", status: http.StatusOK, body: "<!doctype html>spa"},
		{path: "/assets/app.js", status: http.StatusNotFound},
		{path: "/missing.png", status: http.StatusNotFound},
	}

	handler := New(root)
	for _, tc := range cases {
		t.Run(tc.path, func(t *testing.T) {
			recorder := httptest.NewRecorder()
			handler.ServeHTTP(recorder, httptest.NewRequest(http.MethodGet, tc.path, nil))

			if recorder.Code != tc.status {
				t.Fatalf("status = %d, want %d", recorder.Code, tc.status)
			}
			if tc.body != "" && !strings.Contains(recorder.Body.String(), tc.body) {
				t.Fatalf("body = %q, want it to contain %q", recorder.Body.String(), tc.body)
			}
		})
	}
}

// The docs subtree is the only place a directory index exists. It is built by site/ into
// dist/apps, so /apps/wechat must serve apps/wechat/index.html — and a path that was not
// built must 404 rather than fall through to the SPA shell under its own canonical URL.
func TestDocsSubtreeServesDirectoryIndex(t *testing.T) {
	root := t.TempDir()
	write := func(rel, content string) {
		t.Helper()
		full := filepath.Join(root, filepath.FromSlash(rel))
		if err := os.MkdirAll(filepath.Dir(full), 0o755); err != nil {
			t.Fatalf("mkdir %s: %v", rel, err)
		}
		if err := os.WriteFile(full, []byte(content), 0o644); err != nil {
			t.Fatalf("write %s: %v", rel, err)
		}
	}
	write("index.html", "<!doctype html>spa")
	write("apps/index.html", "<!doctype html>docs-index")
	write("apps/wechat/index.html", "<!doctype html>wechat")
	write("apps/wechat.md", "# 微信")
	write("apps/_astro/base.css", "body{}")

	cases := []struct {
		name        string
		path        string
		status      int
		location    string
		body        string
		contentType string
		cache       string
	}{
		{name: "index with slash", path: "/apps/", status: http.StatusOK, body: "docs-index", cache: "s-maxage=3600"},
		{name: "index redirects to slash", path: "/apps", status: http.StatusMovedPermanently, location: "/apps/"},
		{name: "doc with slash", path: "/apps/wechat/", status: http.StatusOK, body: "wechat", cache: "s-maxage=3600"},
		{name: "doc redirects to slash", path: "/apps/wechat", status: http.StatusMovedPermanently, location: "/apps/wechat/"},
		{name: "unbuilt doc is not the spa", path: "/apps/nope/", status: http.StatusNotFound},
		{name: "unbuilt doc path is not the spa", path: "/apps/nope", status: http.StatusNotFound},
		{name: "hashed asset is immutable", path: "/apps/_astro/base.css", status: http.StatusOK, cache: "immutable"},
		{name: "markdown twin", path: "/apps/wechat.md", status: http.StatusOK, body: "# 微信", contentType: "text/markdown"},
	}

	handler := New(root)
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			recorder := httptest.NewRecorder()
			handler.ServeHTTP(recorder, httptest.NewRequest(http.MethodGet, tc.path, nil))

			if recorder.Code != tc.status {
				t.Fatalf("status = %d, want %d", recorder.Code, tc.status)
			}
			if tc.location != "" && recorder.Header().Get("Location") != tc.location {
				t.Fatalf("Location = %q, want %q", recorder.Header().Get("Location"), tc.location)
			}
			if tc.body != "" && !strings.Contains(recorder.Body.String(), tc.body) {
				t.Fatalf("body = %q, want it to contain %q", recorder.Body.String(), tc.body)
			}
			if tc.contentType != "" && !strings.HasPrefix(recorder.Header().Get("Content-Type"), tc.contentType) {
				t.Fatalf("Content-Type = %q, want prefix %q", recorder.Header().Get("Content-Type"), tc.contentType)
			}
			if tc.cache != "" && !strings.Contains(recorder.Header().Get("Cache-Control"), tc.cache) {
				t.Fatalf("Cache-Control = %q, want it to contain %q", recorder.Header().Get("Cache-Control"), tc.cache)
			}
		})
	}
}

// /files must never gain directory-index behavior: the docs rule is scoped to /apps, and this
// is the test that notices if someone later generalises it to "any existing directory".
func TestDocsRuleDoesNotLeakIntoDriveAddresses(t *testing.T) {
	root := t.TempDir()
	if err := os.WriteFile(filepath.Join(root, "index.html"), []byte("<!doctype html>spa"), 0o644); err != nil {
		t.Fatalf("write index.html: %v", err)
	}
	photos := filepath.Join(root, "files", "Photos")
	if err := os.MkdirAll(photos, 0o755); err != nil {
		t.Fatalf("mkdir: %v", err)
	}
	if err := os.WriteFile(filepath.Join(photos, "index.html"), []byte("<!doctype html>photos"), 0o644); err != nil {
		t.Fatalf("write: %v", err)
	}

	recorder := httptest.NewRecorder()
	New(root).ServeHTTP(recorder, httptest.NewRequest(http.MethodGet, "/files/Photos", nil))

	if recorder.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200", recorder.Code)
	}
	if !strings.Contains(recorder.Body.String(), "spa") {
		t.Fatalf("body = %q, want the SPA shell, not a directory index", recorder.Body.String())
	}
}
