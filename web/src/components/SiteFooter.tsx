import { Link } from "react-router";
import { t } from "../i18n";
import styles from "./SiteFooter.module.css";

/**
 * The public footer. It is the same strip on the home page, the legal pages and the sign-in
 * screen, so the three public surfaces end the same way the app docs do (site/'s Base.astro
 * mirrors this markup — it renders without JavaScript and cannot import a React component).
 *
 * Like AppHeader's export-guides link, `/apps` is a plain <a>: it is a static document outside the
 * SPA router.
 */
export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <p className={styles.note}>{t("footer.copyright", { year: new Date().getFullYear() })}</p>
        <nav className={styles.links} aria-label={t("nav.public")}>
          <a href="/apps/">{t("nav.exportGuides")}</a>
          <Link to="/privacy">{t("legal.privacy")}</Link>
          <Link to="/terms">{t("legal.terms")}</Link>
        </nav>
      </div>
    </footer>
  );
}
