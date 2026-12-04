import { Link } from "react-router";
import type { AuthUser } from "../api/client";
import { t } from "../i18n";
import { BrandMark } from "./BrandMark";
import styles from "./AppHeader.module.css";

/**
 * The one top bar, on every page and in every session state. The shell is always the same —
 * brand, the export-guides link, the account slot — and only two things change with the session:
 *
 *   - signed in: the brand is the drive root (`/files/`) and the slot is the account chip;
 *   - signed out: the brand is the public home (`/`) and the slot is the sign-in link.
 *
 * `showAction={false}` is for the sign-in page, where a "sign in" button next to the form is
 * noise; the bar is otherwise identical, so the page still reads as the same site.
 *
 * The export-guides link is a plain <a>: `/apps` is the static Astro build, not an SPA route, so a
 * React Router <Link> would fall through to the catch-all instead of loading the document.
 */
export function AppHeader({
  user,
  showAction = true,
}: {
  user: AuthUser | null;
  showAction?: boolean;
}) {
  return (
    <header className={styles.topbar}>
      <div className={styles.topbarInner}>
        <Link className={styles.brand} to={user ? "/files/" : "/"} title={t("nav.home")}>
          <BrandMark className={styles.brandMark} />
          <span className={styles.brandText}>{t("app.name")}</span>
        </Link>

        <div className={styles.spacer} />

        <nav className={styles.nav} aria-label={t("nav.public")}>
          <a className={styles.navLink} href="/apps/">
            {t("nav.exportGuides")}
          </a>
        </nav>

        {user ? (
          <AccountLink user={user} />
        ) : showAction ? (
          <Link className={styles.signIn} to="/login">
            {t("nav.signIn")}
          </Link>
        ) : null}
      </div>
    </header>
  );
}

/** The account chip. It is the rightmost item in every signed-in state. */
export function AccountLink({ user }: { user: AuthUser }) {
  return (
    <Link
      className={styles.account}
      to="/settings"
      title={t("nav.settings")}
      aria-label={t("nav.settingsFor", { email: user.email })}
    >
      <span className={styles.avatar}>{user.email.slice(0, 1).toUpperCase()}</span>
      <span className={styles.email}>{user.email}</span>
    </Link>
  );
}
