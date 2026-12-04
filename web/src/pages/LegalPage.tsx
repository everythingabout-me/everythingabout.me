import { SiteFooter } from "../components/SiteFooter";
import { SiteHeader } from "../components/SiteHeader";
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
 * It borrows the public chrome (header and footer) rather than carrying its own brand row, so
 * a policy opened from the sign-in screen or from the home page is visibly the same site. The
 * header gets no session: this page never asks who is reading it, and the drive link works for
 * both a signed-in reader and a stranger.
 */
export function LegalPage({ documentKey }: { documentKey: LegalDocumentKey }) {
  const doc = legalDocument(documentKey);
  const title = t(titles[documentKey]);

  return (
    <div className={styles.page}>
      <title>{`${title} · ${t("app.name")}`}</title>
      <SiteHeader />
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
