import { useLoaderData } from "react-router";
import type { AuthUser } from "../api/client";
import { AppHeader } from "../components/AppHeader";
import { SiteFooter } from "../components/SiteFooter";
import { t, type MessageKey } from "../i18n";
import { legalDocument, type LegalDocumentKey } from "./legal/documents";
import styles from "./LegalPage.module.css";

const titles: Record<LegalDocumentKey, MessageKey> = {
  privacy: "legal.privacy",
  terms: "legal.terms",
};

/**
 * A public document page: no account required, so it can be linked from anywhere.
 *
 * It reads the session only so the shared bar ends the same way it does on the home page —
 * account chip or sign-in — and so the brand goes to the drive for a signed-in reader. The
 * document itself never depends on that answer.
 */
export function LegalPage({ documentKey }: { documentKey: LegalDocumentKey }) {
  const doc = legalDocument(documentKey);
  const title = t(titles[documentKey]);
  const { user } = useLoaderData() as { user: AuthUser | null };

  return (
    <div className={styles.page}>
      <title>{`${title} · ${t("app.name")}`}</title>
      <AppHeader user={user} />
      <main className={styles.main}>
        <article className={styles.article}>
          <h1 className={styles.title}>{title}</h1>
          <p className={styles.updated}>{t("legal.updated", { date: doc.updated })}</p>
          {doc.intro.map((paragraph, index) => (
            <p key={index} className={styles.lead}>
              {paragraph}
            </p>
          ))}
          {doc.sections.map((section) => (
            <section key={section.heading} className={styles.section}>
              <h2 className={styles.heading}>{section.heading}</h2>
              {section.paragraphs.map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
              {section.bullets ? (
                <ul className={styles.list}>
                  {section.bullets.map((bullet, index) => (
                    <li key={index}>{bullet}</li>
                  ))}
                </ul>
              ) : null}
            </section>
          ))}
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
