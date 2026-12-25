// One layout for all text pages: About, Contact, FAQ, Shipping, Returns, Terms and Privacy.
// The texts are in texts.jsx.

import { usePageInfo } from '../../utils/usePageInfo';

export default function InfoPage({ page }) {
  usePageInfo(page.title);

  return (
    <article className="container section info-page">
      <h1 className="page-title">{page.title}</h1>
      {page.intro && <p className="page-subtitle">{page.intro}</p>}
      {page.isDraft && (
        <p className="draft-note">
          <strong>DRAFT.</strong> The shop owner still has to check and approve this text.
        </p>
      )}
      {page.sections.map((section) => (
        <section key={section.title}>
          <h2>{section.title}</h2>
          {section.text}
        </section>
      ))}
    </article>
  );
}
