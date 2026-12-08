import { Link, useLoaderData } from "react-router";
import type { AuthUser } from "../api/client";
import { AppHeader } from "../components/AppHeader";
import { SiteFooter } from "../components/SiteFooter";
import { t } from "../i18n";
import styles from "./HomePage.module.css";

/**
 * The public front door: three statements, no mock product inside them.
 *
 * `/` used to redirect to `/files`, which sent a visitor without a session to `/login`: the
 * first thing anyone saw was a form, and the public pages that already exist (`/apps`, the
 * privacy policy and the terms) had no way in. The site now opens with a page anyone can read
 * and the drive keeps its own address behind the session.
 *
 * The page makes one argument in three lines — record everything, the data stays yours, enough
 * records and the structure appears. They are set at the same weight because none of them is a
 * subtitle for another; the paragraphs under them only carry the concrete details (plain files,
 * your own storage, the timeline). There is deliberately no invented screenshot here: a preview
 * that is not the real drive teaches a visitor the wrong thing.
 *
 * The loader reads the session only to choose the primary action (open the drive vs sign in).
 * It never redirects: this page has to render for someone who has no account yet.
 */
export function HomePage() {
  const { user } = useLoaderData() as { user: AuthUser | null };

  return (
    <div className={styles.page}>
      <title>{t("meta.homeTitle")}</title>
      <AppHeader user={user} />

      <main className={styles.main}>
        <section className={styles.hero}>
          <h1 className={styles.heading}>{t("home.title")}</h1>
          <p className={styles.lead}>{t("home.lead")}</p>

          <div className={styles.actions}>
            <Link className={styles.primary} to={user ? "/files/" : "/login"}>
              {t(user ? "home.openDrive" : "home.start")}
            </Link>
            {/* /apps is the static Astro build, not an SPA route, so this must be a real link. */}
            <a className={styles.secondary} href="/apps/">
              {t("home.importCta")}
              <span className={styles.arrow} aria-hidden="true">
                →
              </span>
            </a>
          </div>
        </section>

        <section className={styles.chapter}>
          <h2 className={styles.heading}>{t("home.principleTitle")}</h2>
          <p className={styles.chapterText}>{t("home.principleText")}</p>
        </section>

        <section className={styles.chapter}>
          <h2 className={styles.heading}>{t("home.timeTitle")}</h2>
          <p className={styles.chapterText}>{t("home.timeText")}</p>
          <a className={styles.chapterLink} href="/apps/">
            {t("home.timeCta")}
            <span className={styles.arrow} aria-hidden="true">
              →
            </span>
          </a>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
