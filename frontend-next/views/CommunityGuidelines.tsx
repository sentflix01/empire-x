/**
 * Community Guidelines (audit NB-117). The rules for everything people post,
 * send and sell, how we enforce them and how to contest a decision.
 *
 * The source text is docs/trust-safety/COMMUNITY_STANDARDS.md; keep the two in
 * step and update POLICY_DATES.guidelines when either changes. Enforcement here
 * must match what the product does (backend/lib/moderation.ts: remove, warn,
 * suspend, each with a reason sent to the person; backend/lib/clef.ts: automatic
 * check of posts and messages). Appeals: backend/lib/appeals.ts, in the app
 * (/account/standing) and signed out (/appeal).
 */
import React from 'react';
import Link from 'next/link';
import { BookOpen } from 'lucide-react';
import { APPEAL_REPLY_DAYS, APPEAL_WINDOW_DAYS, CONTACT_EMAIL, LEGAL_ADDRESS, LEGAL_NAME, POLICY_DATES, mailto } from '@/lib/legalIdentity';

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`${id}-title`} className="border-b border-border/40 px-5 py-4 last:border-0">
      <h3 id={`${id}-title`} className="text-sm font-semibold text-foreground">{title}</h3>
      <div className="mt-2 space-y-2 text-sm leading-relaxed text-muted-foreground">{children}</div>
    </section>
  );
}

function List({ items }: { items: React.ReactNode[] }) {
  return (
    <ul className="list-disc space-y-1 pl-5">
      {items.map((item, i) => <li key={i}>{item}</li>)}
    </ul>
  );
}

/** The guidelines themselves; shown on /community-guidelines and in the Service Agreement tab. */
export function CommunityGuidelinesContent() {
  const appealLink = <a href={mailto('Appeal')} className="text-primary hover:underline">{CONTACT_EMAIL}</a>;
  return (
    <div className="overflow-hidden rounded-2xl border border-border/50 bg-card">
      <Section id="cg-intro" title="1. Who these rules are for">
        <p>These guidelines apply to everything on Nodbusiness: posts, comments, stories, messages, reviews, product and service listings, business profiles and business websites. They apply to everyone, in every language, together with the <Link href="/service-agreement?tab=terms" className="text-primary hover:underline">Terms of Service</Link> and the <Link href="/service-agreement?tab=seller" className="text-primary hover:underline">Seller Agreement</Link>. Ethiopian law applies too.</p>
      </Section>

      <Section id="cg-safe" title="2. Keep people safe">
        <List items={[
          'No threats of violence, calls for violence, or praise for violent attacks.',
          <>No content that sexualises anyone under 18, and no contact with a child for sexual purposes. We remove it, suspend the account and report it to the authorities.</>,
          'No encouraging or explaining suicide or self-harm. Talking about mental health and recovery is welcome.',
        ]} />
        <p>If someone is in immediate danger, call your local emergency services first.</p>
      </Section>

      <Section id="cg-respect" title="3. Respect people">
        <List items={[
          'No hate speech: no attacks on people because of their ethnicity, nationality, religion, sex, gender, disability, illness or age.',
          'No harassment or bullying: no repeated unwanted contact, insults aimed at a person, or sexual messages nobody asked for.',
          'No sharing someone’s private information (phone number, home address, ID documents, private photos or private messages) to expose or harm them.',
          'No intimate images of anyone without their consent, and no photos or videos that identify a private person against their wishes.',
          'No groups or accounts that promote hatred, terrorism or violence.',
        ]} />
      </Section>

      <Section id="cg-honest" title="4. Be honest">
        <List items={[
          'No pretending to be another person, business or organisation, and no fake accounts.',
          'No false information that can cause real harm, such as fake cures, fake emergencies or false claims meant to stir up violence.',
          'Reviews must describe a real experience. Do not review your own business, buy reviews, or organise attacks with bad reviews.',
          'You may use AI to help you write, but not to fake reviews, fake businesses or real people.',
        ]} />
        <p>We do not remove posts just because they are controversial, unpopular or critical, including criticism of Nodbusiness.</p>
      </Section>

      <Section id="cg-trade" title="5. Buy and sell fairly">
        <p>These must never be listed or sold:</p>
        <List items={[
          'Weapons, ammunition and explosives',
          'Illegal drugs, and medicines that need a prescription or licence',
          'Counterfeit or pirated goods, and stolen goods',
          'Fake documents, such as IDs, certificates or licences',
          'Protected wildlife and products made from it',
          'Sexually explicit material',
          'Investments, securities or financial advice that need a licence you do not have',
          'People: no human trafficking, forced labour or sexual services',
          'Anything else that is illegal in Ethiopia or where the buyer lives',
        ]} />
        <p>Listings must be accurate: real photos, the real price with no hidden charges, and honest stock and delivery times. No fake countdowns or fake &ldquo;limited stock&rdquo;, and no agreeing prices with other sellers.</p>
        <p><strong>Nodbusiness never holds your money.</strong> Pay only to the payment accounts shown on the seller’s business page. Sellers: never mark an order paid before the money arrives, and never ask a buyer to pay an account that is not on your business page.</p>
      </Section>

      <Section id="cg-integrity" title="6. Keep Nodbusiness working">
        <List items={[
          'No spam: no mass unsolicited messages, repeated posts or fake likes, follows or views.',
          'No scams, phishing links or harmful software.',
          'No trying to get into other people’s accounts or our systems, and no bots or scraping without our written permission.',
          'Apps and integrations that use Nodbusiness must follow these rules, and may use the data they get only for the purpose they told people about.',
          'Post only photos, videos and text that you own or have permission to use.',
        ]} />
      </Section>

      <Section id="cg-enforce" title="7. How we enforce these rules">
        <List items={[
          'Posts and messages are checked automatically when you send them. Obvious spam or rule-breaking text can be blocked before it is posted, and doubtful content is sent to our team.',
          'Anyone can report a post, comment, message or person with the Report button. People on our team, not a machine, review every report.',
          'Depending on how serious it is and what happened before, we may remove the content, warn you, or suspend your account. A suspended account cannot sign in.',
          'When we act, we send you a notification that says what we did and why. If you reported something, we tell you the outcome. We never tell anyone who reported them.',
          'We report child sexual abuse material and credible threats to life to the authorities.',
          'Reporting people falsely to harm them also breaks these rules.',
        ]} />
      </Section>

      <Section id="cg-appeal" title="8. If you think we got it wrong">
        <p>You can appeal each decision once, within {APPEAL_WINDOW_DAYS} days of it. If you can sign in, open <Link href="/account/standing" className="text-primary hover:underline">Privacy &amp; Security → Account standing</Link>, choose the decision and tell us why you think it was wrong; the notification about the decision links there too.</p>
        <p>If your account is suspended, go to the <Link href="/appeal" className="text-primary hover:underline">appeal page</Link>, enter the email address of your account, and type the code we email you. You can then see the decisions about your account and appeal them without signing in.</p>
        <p>Someone other than the person who made the decision reviews your appeal whenever our team has another reviewer (always for child-safety decisions). We aim to reply within {APPEAL_REPLY_DAYS} days. If we got it wrong, we restore the content, lift the suspension or withdraw the warning, and we tell you the outcome either way. If you cannot use the appeal page, email {appealLink} with the subject “Appeal”. This does not affect your right to go to court or to a regulator.</p>
      </Section>

      <Section id="cg-report" title="9. Report a problem">
        <p>Use the Report button on the post, comment, message or profile. You can also email {CONTACT_EMAIL}; for anything involving a child’s safety, put “URGENT child safety” in the subject.</p>
      </Section>
    </div>
  );
}

/** Standalone page: /community-guidelines. */
export default function CommunityGuidelinesPage() {
  return (
    <div className="mx-auto max-w-lg space-y-4 px-4 pb-10 pt-4">
      <div className="rounded-2xl bg-inverse p-5 text-white">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/15">
            <BookOpen className="h-5 w-5 text-white" aria-hidden="true" />
          </div>
          <div>
            <h1 data-page-guide="guidelines-heading" className="text-lg font-bold leading-tight">Community Guidelines</h1>
            <p className="text-xs text-white/70">{LEGAL_NAME} · {LEGAL_ADDRESS} · Last updated {POLICY_DATES.guidelines}</p>
          </div>
        </div>
      </div>
      <CommunityGuidelinesContent />
      <p className="text-center text-xs text-muted-foreground">
        Other policies: <Link href="/service-agreement" className="text-primary hover:underline">Service Agreement</Link>
      </p>
    </div>
  );
}
