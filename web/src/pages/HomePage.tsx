import { Link, useLoaderData } from "react-router";
import type { AuthUser } from "../api/client";
import { BrandMark } from "../components/BrandMark";
import { SiteFooter } from "../components/SiteFooter";
import { SiteHeader } from "../components/SiteHeader";
import { t } from "../i18n";
import styles from "./HomePage.module.css";

/**
 * The public front door.
 *
 * `/` used to redirect to `/files`, which sent a visitor without a session to `/login`: the
 * first thing anyone saw was a form, and the public pages that already exist (`/apps`, the
 * privacy policy and the terms) had no way in. A site whose only entrance is a login screen is
 * not private, it is just unfindable, so `/` is now a page anyone can read and the drive keeps
 * its own address behind the session.
 *
 * The loader reads the session only to choose the primary action (open the drive vs sign in).
 * It never redirects: this page has to render for someone who has no account yet.
 */
export function HomePage() {
  const { user } = useLoaderData() as { user: AuthUser | null };

  return (
    <div className={styles.page}>
      <title>{t("meta.homeTitle")}</title>
      <SiteHeader user={user} />

      <main className={styles.main}>
        <section className={styles.hero}>
          <BrandMark className={styles.mark} size={56} />
          <p className={styles.kicker}>{t("home.kicker")}</p>
          <h1 className={styles.title}>{t("home.title")}</h1>
          <p className={styles.lead}>{t("home.lead")}</p>

          <div className={styles.actions}>
            <Link className={styles.primary} to={user ? "/files/" : "/login"}>
              {t(user ? "home.openDrive" : "home.start")}
            </Link>
            <a className={styles.secondary} href="/apps/">
              {t("home.docsCta")}
            </a>
          </div>
        </section>

        <section className={styles.features} aria-label={t("home.featuresLabel")}>
          <article className={styles.feature}>
            <span className={styles.index} aria-hidden="true">
              01
            </span>
            <h2 className={styles.featureTitle}>{t("home.featureFilesTitle")}</h2>
            <p className={styles.featureText}>{t("home.featureFilesText")}</p>
          </article>
          <article className={styles.feature}>
            <span className={styles.index} aria-hidden="true">
              02
            </span>
            <h2 className={styles.featureTitle}>{t("home.featureStreamTitle")}</h2>
            <p className={styles.featureText}>{t("home.featureStreamText")}</p>
          </article>
          <article className={styles.feature}>
            <span className={styles.index} aria-hidden="true">
              03
            </span>
            <h2 className={styles.featureTitle}>{t("home.featureStorageTitle")}</h2>
            <p className={styles.featureText}>{t("home.featureStorageText")}</p>
          </article>
        </section>

        <section className={styles.docs}>
          <div className={styles.docsCopy}>
            <h2 className={styles.docsTitle}>{t("home.docsTitle")}</h2>
            <p className={styles.docsText}>{t("home.docsText")}</p>
          </div>
          {/* /apps is the static Astro build, not an SPA route, so this must be a real link. */}
          <a className={styles.docsLink} href="/apps/">
            {t("home.docsCta")}
            <span aria-hidden="true"> →</span>
          </a>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
