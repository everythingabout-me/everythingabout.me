import { Link } from "react-router";
import type { AuthUser } from "../api/client";
import { t } from "../i18n";
import { AccountLink } from "./AppHeader";
import { BrandMark } from "./BrandMark";
import styles from "./AppHeader.module.css";

/**
 * The public top bar: the same shell as the signed-in `AppHeader`, but the brand is the site
 * home and the right-hand slot is the action a visitor can take.
 *
 * `user` has three states because the pages that use this bar know different things:
 *   - an account: show the account chip, exactly like the app;
 *   - `null`: the page read the session and there is none, so offer sign-in;
 *   - omitted: the page is static (the legal pages never fetch the session), so the honest
 *     action is the drive itself — `/files/` sends a signed-out visitor through `/login` and
 *     a signed-in one straight to the tree.
 *
 * The app docs link is a plain <a>, not a React Router <Link>: `/apps` is a static build served
 * by Go and is deliberately not an SPA route, so a client-side navigation would fall through to
 * the router's catch-all instead of loading the docs document.
 */
export function SiteHeader({ user }: { user?: AuthUser | null }) {
  let action;
  if (user) {
    action = <AccountLink user={user} />;
  } else if (user === null) {
    action = (
      <Link className={styles.signIn} to="/login">
        {t("nav.signIn")}
      </Link>
    );
  } else {
    action = (
      <a className={styles.signIn} href="/files/">
        {t("nav.openDrive")}
      </a>
    );
  }

  return (
    <header className={styles.topbar}>
      <div className={styles.topbarInner}>
        <Link className={`${styles.brand} ${styles.brandPublic}`} to="/" title={t("nav.home")}>
          <BrandMark className={styles.brandMark} />
          <span className={styles.brandText}>{t("app.name")}</span>
        </Link>

        <nav className={styles.nav} aria-label={t("nav.public")}>
          <a className={styles.navLink} href="/apps/">
            {t("nav.appDocs")}
          </a>
        </nav>

        <div className={styles.spacer} />

        {action}
      </div>
    </header>
  );
}
