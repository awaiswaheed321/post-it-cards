// Sends content-free email alerts ("new note", "new comment") to the other person
// via EmailJS (client-side, no backend). No note/comment text is included — only
// who it's from and a link — so end-to-end encryption is preserved. Each alert
// no-ops until its EmailJS template is configured.

const APP_URL = 'https://postcards.awaiswaheed.net';

async function send(templateId: string | undefined, params: Record<string, string>): Promise<void> {
  const serviceId = process.env.NEXT_PUBLIC_EMAILJS_SERVICE_ID;
  const publicKey = process.env.NEXT_PUBLIC_EMAILJS_PUBLIC_KEY;
  if (!serviceId || !templateId || !publicKey || !params.to_email) return;

  try {
    const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_id: serviceId,
        template_id: templateId,
        user_id: publicKey,
        template_params: { ...params, app_url: APP_URL },
      }),
    });
    if (!res.ok) console.error('notify failed:', res.status, await res.text());
  } catch (err) {
    console.error('notify error:', err);
  }
}

export async function notifyNewNote(
  toEmail: string,
  toName: string,
  fromName: string,
): Promise<void> {
  await send(process.env.NEXT_PUBLIC_EMAILJS_TEMPLATE_ID, {
    to_email: toEmail,
    to_name: toName,
    from_name: fromName,
  });
}

// `onRecipientsNote`: whether the comment is on the recipient's note ("your note")
// or on the commenter's own note ("their note").
export async function notifyNewComment(
  toEmail: string,
  toName: string,
  fromName: string,
  onRecipientsNote: boolean,
): Promise<void> {
  await send(process.env.NEXT_PUBLIC_EMAILJS_COMMENT_TEMPLATE_ID, {
    to_email: toEmail,
    to_name: toName,
    from_name: fromName,
    note_owner: onRecipientsNote ? 'your' : 'their',
  });
}
