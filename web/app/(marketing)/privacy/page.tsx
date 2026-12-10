import type { Metadata } from "next";
import Link from "next/link";
import LegalPage, { type LegalSection } from "@/components/legal-page";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "What information FlexiHost collects, why we collect it, who we share it with, and the choices you have.",
  alternates: { canonical: "/privacy" },
};

// Starter text based on what the app stores today. Have it reviewed before launch.
const sections: LegalSection[] = [
  {
    title: "Information we collect",
    body: (
      <ul>
        <li>
          <b>Account details:</b> your email address and, when you add it, your phone number.
        </li>
        <li>
          <b>Wallet and orders:</b> top-ups, payments, refunds and the orders you place. That includes the links you submit for
          boosting, the numbers and SMS codes for your number orders, and the login details of accounts you buy. We store those
          login details encrypted.
        </li>
        <li>
          <b>Telegram:</b> if you link our bot, your Telegram user ID so the bot can recognise you.
        </li>
        <li>
          <b>Messages:</b> what you send us through the contact form or the newsletter signup.
        </li>
        <li>
          <b>Technical data:</b> a sign-in cookie that keeps you logged in, and your light or dark theme choice, saved in your
          browser.
        </li>
      </ul>
    ),
  },
  {
    title: "How we use it",
    body: (
      <ul>
        <li>to sign you in and keep your account and wallet secure;</li>
        <li>to process payments, deliver orders and issue refunds;</li>
        <li>to answer your messages and give support;</li>
        <li>to send service emails such as sign-in codes, and updates if you subscribe to them;</li>
        <li>to prevent fraud and abuse, and to meet our legal obligations.</li>
      </ul>
    ),
  },
  {
    title: "Who we share it with",
    body: (
      <>
        <p>We don&apos;t sell your personal information. We share only what each partner needs to do its job:</p>
        <ul>
          <li>
            <b>Payment partners</b> (such as Paystack, Korapay and QuestPay) to process wallet top-ups.
          </li>
          <li>
            <b>Service suppliers</b> that provide numbers, boosting and accounts. They receive the order details needed to
            deliver, such as the link you want boosted, but not your email or phone number.
          </li>
          <li>
            <b>Brevo</b> to deliver our emails, such as sign-in codes.
          </li>
          <li>
            <b>JaccForms</b> to receive contact form and newsletter submissions.
          </li>
          <li>
            <b>Telegram</b>, if you choose to use our bot.
          </li>
          <li>Hosting and database providers that run our service.</li>
          <li>Authorities, when the law requires it.</li>
        </ul>
      </>
    ),
  },
  {
    title: "Cookies",
    body: (
      <p>
        We use one essential cookie to keep you signed in. We don&apos;t use advertising cookies. Your theme preference is saved
        in your browser&apos;s local storage and never sent to us.
      </p>
    ),
  },
  {
    title: "How long we keep it",
    body: (
      <p>
        We keep your account information while your account is open. We keep order and payment records for as long as needed for
        support, refunds, accounting and the law. Newsletter subscriptions last until you unsubscribe.
      </p>
    ),
  },
  {
    title: "Security",
    body: (
      <p>
        Sign-in uses one-time email codes instead of passwords, sessions are signed, and delivered account credentials are
        encrypted. No system is perfectly secure, so please keep access to your email safe and tell us if you notice anything
        unusual.
      </p>
    ),
  },
  {
    title: "Your rights",
    body: (
      <p>
        Under the Nigeria Data Protection Act 2023 and other laws that may apply to you, you can ask to access, correct or delete
        your personal information, object to some uses, or withdraw consent, for example by unsubscribing from updates. To make
        a request, contact us using the details below.
      </p>
    ),
  },
  {
    title: "Changes and contact",
    body: (
      <p>
        We may update this policy from time to time and will change the date at the top when we do. For privacy questions or
        requests, use the{" "}
        <Link href="/#contact" className="font-semibold text-brand hover:underline">
          contact form
        </Link>{" "}
        or reach us on WhatsApp or Telegram.
      </p>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      intro={
        <p>
          This policy explains what information FlexiHost collects when you use our website and Telegram bot, how we use it, and
          the choices you have. It works alongside our{" "}
          <Link href="/terms" className="font-semibold text-brand hover:underline">
            Terms of Service
          </Link>
          .
        </p>
      }
      sections={sections}
    />
  );
}
