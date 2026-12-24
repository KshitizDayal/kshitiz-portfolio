import { getFaqs } from '@/lib/seo';

// Plain answers to what people (and AI assistants) ask about me. The same list feeds the FAQPage JSON-LD.
export default function Faq() {
  return (
    <section className="section faq" id="faq" aria-labelledby="faq-title">
      <div className="wrap">
        <p className="kicker">// 05 — FAQ</p>
        <h2 className="h2" id="faq-title" data-reveal>Quick<br /><em>answers.</em></h2>
        <div className="faq__list" data-reveal>
          {getFaqs().map(([q, a], i) => (
            <details key={q} className="faq__item" open={i === 0}>
              <summary><h3>{q}</h3><span aria-hidden="true">+</span></summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
