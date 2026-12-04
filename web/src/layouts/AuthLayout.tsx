import { Outlet } from "react-router";
import { AppHeader } from "../components/AppHeader";
import { SiteFooter } from "../components/SiteFooter";
import { t } from "../i18n";
import styles from "../styles/auth.module.css";

/**
 * The front door: sign-in and choosing an address.
 *
 * It keeps the same top bar as every other page. The bar's account slot is empty here — a
 * "sign in" button next to the sign-in form would say nothing — but the brand, the export-guides link,
 * the height and the hairlines are the ones the rest of the site uses.
 *
 * Wide screens split the page — one plain sentence on the left, the form as a card on the
 * right — because a lone 380px card in the middle of a 1440px window leaves the visitor with
 * no idea what they are signing in to. Narrow screens stack the same two blocks in reading
 * order. The shared footer keeps the docs and the legal pages reachable before an account
 * exists.
 */
export function AuthLayout() {
  return (
    <div className={styles.page}>
      <AppHeader user={null} showAction={false} />
      <main className={`${styles.main} ${styles.mainSplit}`}>
        <div className={styles.aside}>
          <p className={styles.asideText}>{t("auth.aside")}</p>
        </div>
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  );
}
