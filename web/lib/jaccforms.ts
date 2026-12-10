/**
 * Client for JaccForms (https://jaccforms.questlabs.cc/docs/form-endpoint).
 *
 * Sent as form-urlencoded with only an Accept header, which keeps it a CORS "simple request".
 * Fields named `email` become the Reply-To; `_gotcha` is the honeypot (a filled one is dropped silently).
 */
const ENDPOINT = "https://jaccforms.questlabs.cc/api/f/";

export type JaccResult =
  | { ok: true; delayed?: boolean }
  | { ok: false; status: number; message: string; fieldErrors?: Record<string, string> };

const MESSAGES: Record<number, string> = {
  400: "Please fill in the form before sending.",
  402: "Our inbox can't take new messages right now. Please reach us on WhatsApp or Telegram instead.",
  403: "This form can't accept messages from this site yet. Please reach us on WhatsApp or Telegram.",
  404: "This form isn't set up correctly yet. Please reach us on WhatsApp or Telegram.",
  422: "Please check the highlighted fields.",
  429: "You've sent a few messages in a row. Please wait a minute and try again.",
};

export async function submitJaccForm(formKey: string, fields: Record<string, string | undefined>): Promise<JaccResult> {
  const body = new URLSearchParams();
  for (const [name, value] of Object.entries(fields)) {
    if (value !== undefined && value !== "") body.append(name, value);
  }

  let res: Response;
  try {
    res = await fetch(ENDPOINT + encodeURIComponent(formKey), {
      method: "POST",
      headers: { Accept: "application/json" },
      body,
    });
  } catch {
    // Offline, or a response the browser can't read (JaccForms omits CORS headers on some errors).
    return {
      ok: false,
      status: 0,
      message: "We couldn't confirm your message was sent. Please try again, or reach us on WhatsApp or Telegram.",
    };
  }

  // 502: saved in the dashboard, only the email notification failed. The team will still see it.
  if (res.ok || res.status === 502) return { ok: true, delayed: res.status === 502 };

  const data = (await res.json().catch(() => ({}))) as { error?: string; errors?: Record<string, string> };
  return {
    ok: false,
    status: res.status,
    message: MESSAGES[res.status] ?? data.error ?? "Something went wrong. Please try again.",
    fieldErrors: data.errors,
  };
}
