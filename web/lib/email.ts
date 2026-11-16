import { BrevoClient } from "@getbrevo/brevo";

export async function sendOtpEmail(to: string, code: string) {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.BREVO_SENDER_EMAIL;

  if (!apiKey || !senderEmail) {
    if (process.env.NODE_ENV !== "production") {
      console.warn(`[dev] Brevo not configured. OTP for ${to}: ${code}`);
      return;
    }
    throw new Error("Email provider is not configured");
  }

  const brevo = new BrevoClient({ apiKey });
  await brevo.transactionalEmails.sendTransacEmail({
    subject: `${code} is your Flexihost sign-in code`,
    sender: { name: process.env.BREVO_SENDER_NAME || "Flexihost", email: senderEmail },
    to: [{ email: to }],
    htmlContent: `<div style="font-family:Arial,sans-serif;max-width:420px;margin:auto;padding:24px">
      <h2 style="margin:0 0 12px">Your sign-in code</h2>
      <p style="color:#555">Enter this code to sign in to Flexihost. It expires in 10 minutes.</p>
      <p style="font-size:32px;letter-spacing:8px;font-weight:700;margin:24px 0">${code}</p>
      <p style="color:#999;font-size:12px">If you didn't request this, you can ignore this email.</p>
    </div>`,
    textContent: `Your Flexihost sign-in code is ${code}. It expires in 10 minutes.`,
  });
}
