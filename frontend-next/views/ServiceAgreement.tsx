'use client';
/**
 * The published policies (decision 2026-12-09 "Legal texts and community
 * guidelines aligned with the code"). Each tab must describe what the product
 * actually does; the longer drafts in docs/legal/ and docs/trust-safety/ carry
 * the same facts. When a tab's text changes, update its date in
 * POLICY_DATES (lib/legalIdentity.ts). Counsel must review before the
 * production launch.
 */
import React, { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import type { LucideIcon } from 'lucide-react';
import { FileText, Shield, Cookie, Scale, ChevronDown, ChevronUp, Accessibility, BookOpen, RotateCcw } from 'lucide-react';
import ErrorBoundary from '@/components/ErrorBoundary';
import { CommunityGuidelinesContent } from '@/views/CommunityGuidelines';
import {
  APPEAL_WINDOW_DAYS, CONTACT_EMAIL, LEGAL_ADDRESS, LEGAL_NAME, LEGAL_REGISTRATION, POLICY_DATES, mailto,
} from '@/lib/legalIdentity';

type TabId = 'terms' | 'privacy' | 'cookies' | 'seller' | 'refunds' | 'guidelines' | 'accessibility';

const TABS: { id: TabId; label: string; icon: LucideIcon; color: string }[] = [
  { id: 'terms',   label: 'Terms of Service',  icon: Scale,    color: 'text-primary' },
  { id: 'privacy', label: 'Privacy Policy',     icon: Shield,   color: 'text-brand-secondary' },
  { id: 'guidelines', label: 'Community Guidelines', icon: BookOpen, color: 'text-primary' },
  { id: 'cookies', label: 'Cookie Policy',      icon: Cookie,   color: 'text-primary' },
  { id: 'seller',  label: 'Seller Agreement',   icon: FileText, color: 'text-success' },
  { id: 'refunds', label: 'Refund Policy',      icon: RotateCcw, color: 'text-primary' },
  { id: 'accessibility', label: 'Accessibility', icon: Accessibility, color: 'text-primary' },
];

const isTabId = (value: string | null | undefined): value is TabId => TABS.some((t) => t.id === value);

const A = ({ subject }: { subject: string }) => (
  <a href={mailto(subject)} className="text-primary hover:underline">{CONTACT_EMAIL}</a>
);

function Accordion({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-border/40 last:border-0">
      <button type="button" onClick={() => setOpen(v => !v)} aria-expanded={open}
        className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-secondary/30 transition-colors">
        <span className="text-sm font-semibold">{title}</span>
        {open ? <ChevronUp className="w-4 h-4 text-muted-foreground shrink-0" /> : <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" />}
      </button>
      {open && (
        <div className="px-5 pb-4 text-sm text-muted-foreground leading-relaxed space-y-2">
          {children}
        </div>
      )}
    </div>
  );
}

const Card = ({ children }: { children: React.ReactNode }) => (
  <div className="bg-card rounded-2xl border border-border/50 overflow-hidden">{children}</div>
);

function TermsContent() {
  return (
    <Card>
      <Accordion title="1. Acceptance of Terms">
        <p>By creating an account or using Nodbusiness, you agree to these Terms, the <Link href="/community-guidelines" className="text-primary hover:underline">Community Guidelines</Link> and, if you sell, the Seller Agreement. If you do not agree, do not use Nodbusiness. The Privacy Policy explains how we handle your data.</p>
      </Accordion>
      <Accordion title="2. Eligibility">
        <p>You must be <strong>at least 18 years old</strong> to create an account. We ask for your date of birth when you sign up and check it; if it shows you are under 18, no account is created. A business account must be run by someone allowed to act for that business. Accounts are personal and cannot be transferred.</p>
      </Accordion>
      <Accordion title="3. Rules for Using Nodbusiness">
        <p>You must follow the <Link href="/community-guidelines" className="text-primary hover:underline">Community Guidelines</Link> and the law. In particular, you may not:</p>
        <ul className="list-disc list-inside space-y-1 mt-1">
          <li>Post illegal content, or sell counterfeit, stolen or prohibited goods</li>
          <li>Pretend to be another person, business or organisation</li>
          <li>Harass people or attack them for who they are</li>
          <li>Post anything that sexualises children</li>
          <li>Upload harmful software, or try to get into accounts or systems that are not yours</li>
          <li>Scrape Nodbusiness or send automated requests without our written permission</li>
          <li>Use Nodbusiness for fraud, money laundering or terrorism financing</li>
        </ul>
      </Accordion>
      <Accordion title="4. Your Content">
        <p>You keep ownership of what you post. You allow Nodbusiness to store, show and share it inside Nodbusiness so the service works (for example, to show your posts to your followers). This permission ends when you delete the content or your account, except for copies others have already shared and short-lived backups.</p>
      </Accordion>
      <Accordion title="5. How We Enforce These Terms">
        <p>Posts and messages are checked automatically when you send them, and people can report content. Our team reviews reports. If something breaks these Terms or the Community Guidelines, we may remove it, warn you, or suspend your account. We tell you what we did and why in a notification. We may also report serious crimes to the authorities.</p>
        <p><strong>To contest a decision</strong>, appeal it once within {APPEAL_WINDOW_DAYS} days: in the app under <Link href="/account/standing" className="text-primary hover:underline">Privacy &amp; Security → Account standing</Link>, or, if your account is suspended, on the <Link href="/appeal" className="text-primary hover:underline">appeal page</Link> with a code we email to you. A person reviews it again, where possible not the one who decided. See section 8 of the <Link href="/community-guidelines" className="text-primary hover:underline">Community Guidelines</Link>.</p>
      </Accordion>
      <Accordion title="6. Orders and Payments">
        <p>Sellers are responsible for their listings, prices, delivery, returns and refunds. Nodbusiness is not a party to sales between buyers and sellers and <strong>never holds customer money</strong>: buyers pay sellers directly. Businesses pay Nodbusiness only for a plan, through Chapa (ETB) or Stripe (USD). See the Seller Agreement and the Refund Policy.</p>
      </Accordion>
      <Accordion title="7. Intellectual Property">
        <p>The Nodbusiness name, logo and software belong to us. To report content that copies your work or trademark, email <A subject="Copyright or trademark complaint" /> with a link to the content and proof that you own the rights.</p>
      </Accordion>
      <Accordion title="8. Limitation of Liability">
        <p>Nodbusiness is provided as it is, without a guaranteed uptime. As far as the law allows, we are not liable for content other people post or for losses caused by outages, and our total liability to you is limited to the fees you paid us in the 12 months before the claim. Nothing here limits liability that the law does not allow us to limit.</p>
      </Accordion>
      <Accordion title="9. Governing Law">
        <p>These Terms are governed by the laws of Ethiopia, and disputes go to the courts of Addis Ababa. If you are a consumer, you keep the protection of the mandatory consumer laws of the country where you live.</p>
      </Accordion>
      <Accordion title="10. Ending Your Account">
        <p>You can delete your account at any time in Privacy &amp; Security. We may suspend or close an account that seriously or repeatedly breaks these Terms (section 5).</p>
      </Accordion>
      <Accordion title="11. Changes to Terms">
        <p>We will tell you in the app at least 30 days before an important change takes effect. If you keep using Nodbusiness after that date, the new Terms apply.</p>
      </Accordion>
    </Card>
  );
}

/** One retention schedule: the same as docs/legal/PRIVACY_POLICY.md §9. */
const RETENTION: [string, string][] = [
  ['Account and profile', 'Until you delete your account. Then it is deleted or anonymised at once.'],
  ['Sign-in phone number (if you signed up with Telegram or WhatsApp)', 'Until you delete your account.'],
  ['Posts, comments, stories, reactions, follows, saved items and notifications', 'Until you delete them or your account. Stories are shown for 24 hours. Content our team removes is hidden at once and kept for 180 days after the decision or a closed appeal (1 year for child safety), even if you delete your account. Reported content is kept until its case ends.'],
  ['Follow requests', 'Until the person answers or you cancel. A declined or cancelled request is kept for 30 days, then deleted. Deleted with your account.'],
  ['Your business page, website, products and uploaded photos', 'Until you delete them or your account. When you delete your account, they are erased at once. If a file cannot be deleted at that moment, we try again until it is gone. Anything in a past order, and products a customer reviewed, are emptied and hidden instead. A photo that another person also uses stays with their content. Reported or removed content stays hidden until its case ends.'],
  ['Bank details for getting paid, connections to other services and newsletter sign-ups on your website', 'Until you remove them or delete your account.'],
  ['Messages', 'Until you delete them or your account. Messages other people sent you stay in their account.'],
  ['Identity document and selfie (verification)', 'Until you delete your account.'],
  ['Orders and payment receipts', '10 years, for tax and commercial records. If you delete your account, your name, phone, email, address and notes are removed from your orders at once. If you sold something, the buyer and our team still see the name of your business on that order.'],
  ['Gift cards and packages you sold', 'Kept with their orders, also after you delete your account, as proof for the customer who paid.'],
  ['Plan payment records', '10 years, for tax records.'],
  ['Earlier versions of your published website', 'The last 10 for each website, which only you can open. You can delete any of them in Studio, and all are deleted with the website or your account.'],
  ['Waiting lists on a business website (name, phone or email)', 'Until 30 days after the business tells you, or 12 months after you joined. You can leave the list sooner. Deleted with the website, or with your account if you joined signed in.'],
  ['Memberships at a business', 'Until you delete your account, together with the order. The business sees your name, your plan and its end date.'],
  ['Loyalty cards at a business', 'Until you give the card back or delete your account. The business sees your name and how many stamps you have.'],
  ['Location you share with friends', 'Only the latest position, rounded to about 1 km. Hidden after 24 hours without an update and then erased. Erased at once when you turn sharing off, and deleted with your account.'],
  ['Live location (businesses that share it)', 'Only the latest position, replaced at each update and deleted with your account.'],
  ['Reports and moderation decisions', '2 years after the decision.'],
  ['Security and admin activity logs (including IP address)', '1 year.'],
  ['Server logs (IP address, pages requested)', 'Up to 30 days, kept by our hosting providers.'],
  ['Error reports', 'Up to 90 days, kept by Sentry.'],
  ['Backups', '14 days. Deleted data can remain in a backup until it expires.'],
];

function PrivacyContent() {
  return (
    <Card>
      <Accordion title="1. Who We Are">
        <p>{LEGAL_NAME} ({LEGAL_ADDRESS}) decides how your personal data is used on Nodbusiness. Contact: <A subject="Privacy request" />. We follow Ethiopia&rsquo;s Personal Data Protection Proclamation No. 1321/2024 and, for people in the European Union, the GDPR.</p>
      </Accordion>
      <Accordion title="2. What Data We Collect">
        <p><strong>Account:</strong> email address, name, password (stored only as a hash), your Google account ID if you sign in with Google, two-step sign-in settings, the language your emails are written in. If you sign up with Telegram or WhatsApp instead: your phone number, which only you can see, and from Telegram also your name and user ID.</p>
        <p><strong>Profile and business:</strong> photo, bio, the city or address you add, business name and contact details, and the bank or mobile-money accounts you choose to show buyers. If you add them: legal name, manager&rsquo;s name, registration and license details, and a tax number, which only you and our team can see. If you add certificates or awards to your profile: their name, who gave them, the year, the last day, the number and a link.</p>
        <p><strong>What you post and send:</strong> posts, comments, stories, reviews, listings, photos and messages. Messages are stored on our servers and are not end-to-end encrypted. Our team reads a message only when it is reported or when we must investigate abuse or answer a legal request.</p>
        <p><strong>Orders:</strong> name, phone, email, delivery address and notes, plus a payment reference and any receipt photo you upload. Receipts are private: only the buyer and the seller can open them.</p>
        <p><strong>Identity verification (optional):</strong> a photo of your ID document and a selfie. Our team checks them by eye; we do not use face recognition. They are kept in private storage.</p>
        <p><strong>Location:</strong> your device location only when you allow it, to show what is near you; this is not saved. If you turn on location sharing in Privacy &amp; Security (it is off until you do), we save your latest position, rounded to about 1 km, and show it only to the friends you choose. Businesses on the Enterprise plan can share a live location, which anyone viewing that business can see.</p>
        <p><strong>Plan payments:</strong> plan, amount, provider reference and status. Card details go to Stripe or Chapa, never to us.</p>
        <p><strong>Telegram (optional):</strong> if you connect Telegram, your Telegram chat ID.</p>
        <p><strong>Technical and safety data:</strong> IP address, browser and device type, pages requested, error reports, sign-in and security events, and reports you send or that concern you.</p>
      </Accordion>
      <Accordion title="3. Why We Use It (Legal Basis)">
        <ul className="list-disc list-inside space-y-1">
          <li>To provide the service you signed up for: your account, posts, messages, orders and plan (contract)</li>
          <li>To keep Nodbusiness safe: preventing spam, fraud and abuse, and enforcing the Community Guidelines (legitimate interest)</li>
          <li>To meet tax, accounting and other legal duties (legal obligation)</li>
          <li>For optional features you switch on, such as location, push or Telegram notifications and identity verification (consent, which you can withdraw at any time)</li>
        </ul>
        <p>We do not send marketing emails, and we do not sell your personal data.</p>
      </Accordion>
      <Accordion title="4. Who Can See Your Data">
        <ul className="list-disc list-inside space-y-1">
          <li><strong>Everyone:</strong> your public profile, posts, reviews, listings and business pages</li>
          <li><strong>People with an account:</strong> the certificates and awards you add to your profile, except people you blocked or who blocked you</li>
          <li><strong>Sellers you order from:</strong> your name, phone, email and delivery address, to confirm and deliver your order. If the seller connected their own system to Nodbusiness, your order details are also sent there.</li>
          <li><strong>Our team:</strong> to give support, review reports and verification requests, and investigate abuse</li>
          <li><strong>Authorities:</strong> only when the law requires it</li>
          <li><strong>Our service providers</strong>, listed below</li>
        </ul>
      </Accordion>
      <Accordion title="5. Service Providers">
        <p>Each one gets only what it needs to do its job:</p>
        <ul className="list-disc list-inside space-y-1">
          <li><strong>Hosting:</strong> Supabase (database and file storage), Render (our server), Vercel (the website), Upstash (temporary cache and queues)</li>
          <li><strong>Cloudflare:</strong> R2 file storage and database backups (in a private bucket), and an automatic spam and abuse check of the text of posts and messages (Workers AI)</li>
          <li><strong>Plan payments:</strong> Chapa (ETB) and Stripe (USD) receive the payer&rsquo;s details and the amount</li>
          <li><strong>Email:</strong> our email provider (Resend, or Google Gmail) sends sign-in codes, receipts and order emails</li>
          <li><strong>Sign-in:</strong> Google, if you choose &ldquo;Sign in with Google&rdquo;; Telegram or Meta (WhatsApp), if you choose to sign in with one of them to confirm your phone number</li>
          <li><strong>AI features:</strong> what you type into the AI assistant or AI writing tools goes to the AI provider we have switched on: OpenAI, Google Gemini or Anthropic</li>
          <li><strong>Notifications:</strong> your browser&rsquo;s push service (for example Google, Apple or Mozilla) and Telegram, if you turn them on</li>
          <li><strong>Maps and videos:</strong> OpenStreetMap tile servers and YouTube see your IP address when you view a map or play a video, or when a YouTube video plays by itself in the banner at the top of the feed</li>
          <li><strong>Barcode lookups:</strong> Open Food Facts receives the scanned barcode only</li>
          <li><strong>Error monitoring:</strong> Sentry receives technical error details, without your IP address</li>
        </ul>
      </Accordion>
      <Accordion title="6. Automated Checks">
        <p>The text of posts and messages is checked automatically for spam and abuse when you send it. Clear spam can be blocked; anything else that looks wrong goes to a person. Feeds are ordered automatically. Warnings and suspensions are always decided by a person.</p>
      </Accordion>
      <Accordion title="7. International Transfers">
        <p>Our providers run servers in the European Union and the United States, so your data is transferred and stored outside Ethiopia. We use providers that encrypt data in transit and at rest.</p>
      </Accordion>
      <Accordion title="8. How Long We Keep It">
        <ul className="list-disc list-inside space-y-1">
          {RETENTION.map(([what, how]) => <li key={what}><strong>{what}:</strong> {how}</li>)}
        </ul>
      </Accordion>
      <Accordion title="9. Your Rights">
        <p>You can see and correct your data, download a copy and delete your account in <strong>Privacy &amp; Security</strong>. You can also ask us to restrict or stop using your data, object to how we use it, or withdraw consent. Email <A subject="Privacy request" />; we reply within 30 days.</p>
        <p>If you are not happy with our answer, you can complain to the Ethiopian Communications Authority, which supervises personal data protection in Ethiopia, or to the data protection authority where you live.</p>
      </Accordion>
      <Accordion title="10. Security">
        <ul className="list-disc list-inside space-y-1">
          <li>Passwords are stored as bcrypt hashes, never in plain text</li>
          <li>HTTPS for every connection</li>
          <li>Data encrypted at rest by our hosting providers</li>
          <li>Identity documents and receipts in private storage, opened only through links that expire after a few minutes</li>
          <li>Two-step sign-in available, and required for our admins</li>
          <li>Daily backups, kept for 14 days</li>
        </ul>
      </Accordion>
      <Accordion title="11. Children">
        <p>Nodbusiness is for people aged 18 and over. We ask for your date of birth at sign-up and use it only to check your age: we keep the year of birth, when you confirmed it and which Terms you accepted, never the full date. If the date shows someone is under 18, no account is created, or an existing account is restricted so it can only be downloaded or deleted. We do not knowingly collect data from children. If you think a child has an account, tell us and we will delete it.</p>
      </Accordion>
      <Accordion title="12. Contact and Changes">
        <p>Email: <A subject="Privacy request" /><br />Operator: {LEGAL_NAME} · {LEGAL_ADDRESS}<br />{LEGAL_REGISTRATION}</p>
        <p>We will tell you in the app before an important change to this policy takes effect.</p>
      </Accordion>
    </Card>
  );
}

/** The same cookies as docs/legal/COOKIE_POLICY.md §2. */
const COOKIES = [
  { name: 'refresh_token', purpose: 'Keeps you signed in. Sent only to our sign-in service; scripts cannot read it.', duration: '7 days' },
  { name: 'nb_auth', purpose: 'Tells the website you are signed in, so it can show the right page. Holds only the value 1.', duration: '7 days' },
  { name: 'demo_session, demo_track1', purpose: 'Only in the demo showcase: keeps a demo visit apart from real accounts.', duration: 'Until the demo ends' },
];

function CookieContent() {
  return (
    <Card>
      <Accordion title="1. What Cookies Are">
        <p>Cookies are small files your browser stores for a website. We use them only to keep you signed in.</p>
      </Accordion>
      <Accordion title="2. Cookies We Use">
        <div className="space-y-2">
          {COOKIES.map(c => (
            <div key={c.name} className="flex items-start justify-between gap-3 py-1.5 border-b border-border/30 last:border-0">
              <div>
                <p className="text-xs font-semibold font-mono">{c.name}</p>
                <p className="text-xs text-muted-foreground">{c.purpose} ({c.duration})</p>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary-subtle text-primary shrink-0">Required</span>
            </div>
          ))}
        </div>
        <p className="mt-2">All our cookies are strictly necessary. We use <strong>no analytics, advertising or tracking cookies</strong>, so we do not ask for cookie consent.</p>
      </Accordion>
      <Accordion title="3. Other Storage on Your Device">
        <p>Your browser also keeps your language, theme, page-guide choices, whether you paused the feed banner, whether this device updates the location you share, AI-assistant chat history, unsent drafts and messages waiting to be sent while offline. This stays on your device and is not used to track you.</p>
      </Accordion>
      <Accordion title="4. Other Companies">
        <p>Google sign-in, Stripe and Chapa checkout pages, maps and YouTube videos come from other companies, which follow their own cookie policies.</p>
      </Accordion>
      <Accordion title="5. Managing Cookies">
        <p>You can clear cookies and site data in your browser settings. Clearing the refresh_token cookie signs you out.</p>
      </Accordion>
    </Card>
  );
}

function SellerContent() {
  return (
    <Card>
      <Accordion title="1. Seller Eligibility">
        <p>Any registered Nodbusiness user aged 18 or over may create a business profile and list products or services. A business profile must represent a real business that you are allowed to act for.</p>
      </Accordion>
      <Accordion title="2. Product Listings">
        <p>Listings must be accurate: real photos, the real price with no hidden charges, and honest stock and delivery times. Remove items you no longer sell. You may not list anything the <Link href="/community-guidelines" className="text-primary hover:underline">Community Guidelines</Link> prohibit or that is illegal.</p>
      </Accordion>
      <Accordion title="3. Commission & Fees">
        <p>Nodbusiness charges no commission on your sales. One website per account is free (basic sections, up to 50 products and services). Our only fee is a business plan for more (Premium ETB 700, Pro ETB 1,500 per month, 12 months for the price of 10, or custom Enterprise terms).</p>
      </Accordion>
      <Accordion title="4. Payments">
        <p><strong>Nodbusiness never holds customer funds.</strong> Buyers pay you directly, to the payment accounts you show on your business page (bank transfer, mobile money). Only you can confirm on the order that the money arrived. Never mark an order paid before you receive the money, and never ask a buyer to pay an account that is not on your business page. Any balance left in a legacy Nodbusiness wallet can still be withdrawn.</p>
      </Accordion>
      <Accordion title="5. Orders & Fulfilment">
        <p>Sellers are responsible for: confirming orders within 24 hours, delivering what you sold within the stated delivery time, keeping the order status up to date, and responding to buyer messages within 48 hours. Orders you do not confirm expire after 7 days. Failing to fulfil orders may lead to suspension.</p>
      </Accordion>
      <Accordion title="6. Returns & Refunds">
        <p>Buyers can request a return on an order. Respond to return requests within 48 hours: approve or reject, with a reason. If you approve a refund, you pay it back to the buyer directly. Accept returns where the law requires it, for example when the item is damaged or not as described.</p>
        <p>Nodbusiness does not judge disputes or move money between you and the buyer. If a seller does not deliver or does not pay an agreed refund, the buyer can report it, and we may warn, restrict or suspend the seller.</p>
      </Accordion>
      <Accordion title="7. Suspension & Termination">
        <p>We may remove listings, warn you, or suspend your account for fraud, prohibited items, repeated failure to deliver, sustained negative reviews, legal violations, or other serious or repeated breaches. We tell you the reason in a notification. To contest it, appeal within {APPEAL_WINDOW_DAYS} days under Privacy &amp; Security → Account standing, or on the <Link href="/appeal" className="text-primary hover:underline">appeal page</Link> if your account is suspended; a person reviews it again. Your customers&rsquo; payments are never held by us, so a suspension does not hold back your money.</p>
      </Accordion>
      <Accordion title="8. Taxes">
        <p>You are responsible for declaring your income and for any VAT or other taxes on your sales.</p>
      </Accordion>
      <Accordion title="9. Contact">
        <p>Seller support: <A subject="Seller support" /></p>
      </Accordion>
    </Card>
  );
}

/** Mirrors docs/legal/REFUND_POLICY.md (audit NB-127). */
function RefundContent() {
  return (
    <Card>
      <Accordion title="1. Orders Between Buyers and Sellers">
        <p>You pay the seller directly; Nodbusiness never receives order money, so refunds come from the seller. To ask for one, open the order and request a return. The seller approves or rejects it, and pays any agreed refund back to you directly. If the seller does not pay an agreed refund, report the seller in the app or email <A subject="Refund problem" />. We can warn, restrict or suspend the seller, but we cannot pay the refund ourselves.</p>
        <p>An order that has not been paid can simply be cancelled.</p>
      </Accordion>
      <Accordion title="2. Business Plans">
        <ul className="list-disc list-inside space-y-1">
          <li><strong>Within 14 days</strong> of paying for a plan or a renewal: full refund of that period&rsquo;s fee if you cancel</li>
          <li><strong>After 14 days:</strong> no refund; the plan stays active until the end of the paid period</li>
          <li><strong>Moving to a cheaper plan:</strong> the new plan applies from the next period</li>
          <li><strong>If we close your account without you breaking our rules:</strong> refund of the unused part of the period</li>
          <li><strong>Enterprise plans:</strong> as agreed in your contract</li>
        </ul>
        <p>To ask for a refund of a plan, email <A subject="Plan refund" /> with the name of your business. Refunds go back through the original payment provider (Chapa for ETB, Stripe for USD), usually within 5&ndash;10 business days.</p>
      </Accordion>
      <Accordion title="3. How to Ask for a Plan Refund">
        <p>Email <A subject="Plan refund" /> with the business name, plan, payment date and payment reference.</p>
      </Accordion>
      <Accordion title="4. Your Legal Rights">
        <p>This policy does not take away any rights you have under consumer protection law.</p>
      </Accordion>
    </Card>
  );
}

/**
 * Accessibility statement (audit F-055). Based on the November 2026 audit;
 * update the date and known issues whenever they change.
 */
function AccessibilityContent() {
  return (
    <Card>
      <Accordion title="1. Our goal">
        <p>We want everyone to be able to use Nodbusiness, including people who use a screen reader, a keyboard, zoom, high-contrast mode or a small phone. We aim to meet the <strong>Web Content Accessibility Guidelines (WCAG) 2.2, level AA</strong>, the standard also used by the European norm EN 301 549.</p>
      </Accordion>
      <Accordion title="2. How well we meet it">
        <p>Nodbusiness is <strong>partially conformant</strong> with WCAG 2.2 AA: most of it meets the standard, but not every screen has been checked yet.</p>
        <p>In November 2026 we tested 30 page states (guest and signed-in) with the axe-core 4.10.3 checker and by hand: keyboard use, screen width down to 320 pixels, high-contrast (forced colours) mode, dark mode and reduced motion. The problems found on those pages were fixed, and the tested pages now pass.</p>
      </Accordion>
      <Accordion title="3. Known limitations">
        <ul className="list-disc list-inside space-y-1">
          <li>Pages outside that test set have not all been checked yet.</li>
          <li>Business showroom pages show text and photos chosen by each business, which may not always have enough contrast or image descriptions.</li>
          <li>Maps, YouTube videos and Google sign-in come from other companies and follow their own accessibility.</li>
          <li>The Amharic version has not yet been tested with screen readers.</li>
        </ul>
      </Accordion>
      <Accordion title="4. Tell us about a problem">
        <p>If something is hard or impossible to use, email <A subject="Accessibility problem" />. Tell us the page, what you were trying to do, and the device or assistive technology you use. We read every message.</p>
      </Accordion>
      <Accordion title="5. About this statement">
        <p>Prepared on 7 November 2026 from our own audit. We will update it when we test more pages or fix the limitations above.</p>
      </Accordion>
    </Card>
  );
}

const CONTENT: Record<TabId, React.ReactNode> = {
  terms:   <TermsContent />,
  privacy: <PrivacyContent />,
  guidelines: <CommunityGuidelinesContent />,
  cookies: <CookieContent />,
  seller:  <SellerContent />,
  refunds: <RefundContent />,
  accessibility: <AccessibilityContent />,
};

function ServiceAgreementView() {
  const searchParams = useSearchParams();
  const requested = searchParams?.get('tab');
  const [activeTab, setActiveTab] = useState<TabId>(isTabId(requested) ? requested : 'terms');
  const active = TABS.find(t => t.id === activeTab)!;

  return (
    <div className="max-w-lg mx-auto space-y-4 pb-10">

      {/* ── Header ── */}
      <div className="rounded-2xl overflow-hidden bg-inverse p-5 text-white">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-white/15 flex items-center justify-center">
            <Scale className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 data-page-guide="agreement-heading" className="font-bold text-lg leading-tight">Service Agreement</h1>
            <p className="text-white/70 text-xs">{LEGAL_NAME} · {LEGAL_ADDRESS}</p>
          </div>
        </div>
      </div>

      {/* ── Tab bar ── */}
      <div data-page-guide="agreement-tabs" className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
        {TABS.map(t => {
          const Icon = t.icon;
          const isActive = activeTab === t.id;
          return (
            <button key={t.id} type="button" onClick={() => setActiveTab(t.id)} aria-pressed={isActive}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-all shrink-0 border ${
                isActive
                  ? 'bg-foreground text-background border-foreground shadow-sm'
                  : 'bg-card text-muted-foreground border-border/50 hover:bg-secondary'
              }`}>
              <Icon className={`w-3.5 h-3.5 ${isActive ? '' : t.color}`} />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* ── Active section header ── */}
      <div className="px-1">
        <div className="flex items-center gap-2">
          {React.createElement(active.icon, { className: `w-4 h-4 ${active.color}` })}
          <h2 data-page-guide="agreement-section" className="text-base font-bold">{active.label}</h2>
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">Last updated {POLICY_DATES[activeTab]}</p>
      </div>

      {/* ── Content ── */}
      {CONTENT[activeTab]}

      <p className="text-center text-[10px] text-muted-foreground">
        Questions? <A subject="Legal question" />
      </p>
    </div>
  );
}

export default function ServiceAgreementPage() {
  return <ErrorBoundary><ServiceAgreementView /></ErrorBoundary>;
}
