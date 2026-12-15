import type { Metadata } from "next";
import Link from "next/link";
import LegalPage, { type LegalSection } from "@/components/legal-page";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "The terms that apply when you use FlexiHost's foreign numbers, social media boosting and account services.",
  alternates: { canonical: "/terms" },
};

// Starter text based on how the product works today. Have it reviewed before launch.
const sections: LegalSection[] = [
  {
    title: "Who we are",
    body: (
      <p>
        FlexiHost (&quot;we&quot;, &quot;us&quot;) provides virtual phone numbers for receiving SMS verification codes, social
        media boosting, and ready-to-use social media accounts, through our website and our Telegram bot. These terms apply
        whenever you use either of them.
      </p>
    ),
  },
  {
    title: "Your account",
    body: (
      <>
        <p>
          You sign in with your email address and a one-time code. You may be asked to add a phone number. You are responsible
          for keeping access to your email secure and for everything done with your account.
        </p>
        <p>
          If you link our Telegram bot, it uses the same account and wallet as the website. Unlink it at any time from the bot.
        </p>
      </>
    ),
  },
  {
    title: "Wallet and payments",
    body: (
      <ul>
        <li>Purchases are paid from your FlexiHost wallet, in Nigerian naira (₦).</li>
        <li>You top up through our payment partners. Your balance is credited once the payment is confirmed.</li>
        <li>Prices can change with supplier stock and costs. The price you pay is the one confirmed when you place the order.</li>
        <li>Refunds are credited back to your FlexiHost wallet.</li>
      </ul>
    ),
  },
  {
    title: "Foreign Numbers",
    body: (
      <ul>
        <li>You are only charged when a number is assigned to you.</li>
        <li>A one-time number is valid for 20 minutes. Your order page shows a live countdown.</li>
        <li>
          If no code arrives before the time runs out, the number is cancelled and the full amount is refunded to your wallet
          automatically. You can also cancel earlier for a full refund while no code has arrived.
        </li>
        <li>Once a code has been received, the order is complete and can&apos;t be refunded.</li>
      </ul>
    ),
  },
  {
    title: "Social media boosting",
    body: (
      <ul>
        <li>You are responsible for giving us a correct, public link. Orders sent to a wrong or private link may not be delivered.</li>
        <li>Delivery speed depends on the service and the quantity ordered. Progress is shown on your order page.</li>
        <li>If our supplier cancels an order, it is refunded in full. If it is only partly delivered, the undelivered part is refunded.</li>
        <li>
          Platforms sometimes remove followers, likes or views on their own. We can&apos;t control this after an order is
          delivered.
        </li>
      </ul>
    ),
  },
  {
    title: "Social media accounts",
    body: (
      <ul>
        <li>Login details are shown to you on your order page as soon as the order is delivered.</li>
        <li>Change the password and recovery details as soon as you log in. You are responsible for the account from then on.</li>
        <li>If there is a problem with a delivered account, contact us with your order reference and we&apos;ll review it.</li>
      </ul>
    ),
  },
  {
    title: "Orders under review",
    body: (
      <p>
        Sometimes we can&apos;t immediately confirm whether a supplier completed an order. When that happens the order is marked
        &quot;under review&quot;, our team checks it, and you are refunded if it didn&apos;t go through.
      </p>
    ),
  },
  {
    title: "Acceptable use",
    body: (
      <>
        <p>You agree not to use FlexiHost to:</p>
        <ul>
          <li>commit fraud, impersonate others, or get around identity or security checks for unlawful purposes;</li>
          <li>send spam, harass people, or break any law or anyone else&apos;s rights;</li>
          <li>attack, overload, or try to gain unauthorised access to our services.</li>
        </ul>
        <p>
          The apps and platforms you use our services with (for example WhatsApp, Instagram or TikTok) have their own terms. You
          are responsible for following them. FlexiHost is not affiliated with or endorsed by those platforms.
        </p>
        <p>We may suspend accounts that break these terms.</p>
      </>
    ),
  },
  {
    title: "Liability",
    body: (
      <p>
        We work hard to keep FlexiHost available and our suppliers reliable, but our services are provided &quot;as is&quot;.
        To the extent the law allows, our total liability for any order is limited to the amount you paid for it, and we
        aren&apos;t liable for indirect losses such as lost profits or lost access to third-party accounts.
      </p>
    ),
  },
  {
    title: "Changes to these terms",
    body: (
      <p>
        We may update these terms from time to time. When we do, we&apos;ll change the date at the top of this page. Continuing to
        use FlexiHost after a change means you accept the updated terms.
      </p>
    ),
  },
  {
    title: "Governing law and contact",
    body: (
      <p>
        These terms are governed by the laws of the Federal Republic of Nigeria. For questions, use the{" "}
        <Link href="/#contact" className="font-semibold text-brand hover:underline">
          contact form
        </Link>{" "}
        or reach us on WhatsApp or Telegram.
      </p>
    ),
  },
];

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      intro={
        <p>
          Please read these terms before using FlexiHost. By creating an account or placing an order, you agree to them. See our{" "}
          <Link href="/privacy" className="font-semibold text-brand hover:underline">
            Privacy Policy
          </Link>{" "}
          for how we handle your information.
        </p>
      }
      sections={sections}
    />
  );
}
