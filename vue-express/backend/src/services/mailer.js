// Αποστολή email. Κάθε email γράφεται στο outbound_emails (ιστορικό + «Εισερχόμενα επίδειξης»).
//   DEMO_MODE=true  → ΔΕΝ φεύγει προς πραγματικές διευθύνσεις· μόνο αν οριστεί SMTP_URL (π.χ. Mailpit) πάει εκεί.
//   DEMO_MODE=false → φεύγει με SMTP (Resend, Postmark, SES… όλοι δίνουν SMTP· SPF/DKIM στο domain σας).
import nodemailer from 'nodemailer';
import { config } from '../config.js';
import { pool } from '../db.js';

let transport = null;
function getTransport() {
  if (!config.smtpUrl) return null;
  transport ??= nodemailer.createTransport(config.smtpUrl);
  return transport;
}

/**
 * @param {{kind:string, to:string, cc?:string[], subject:string, html:string, text:string, institutionId?:string, headers?:Record<string,string>}} mail
 * @param {import('pg').PoolClient} [client]
 */
export async function sendMail(mail, client = pool) {
  let delivered = false;
  let error = null;
  const t = getTransport();
  if (t) {
    try {
      await t.sendMail({
        from: config.emailFrom,
        to: mail.to,
        cc: mail.cc?.length ? mail.cc : undefined,
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
        headers: mail.headers,
      });
      delivered = true;
    } catch (err) {
      error = err.message;
      // Σε demo, το εσωτερικό inbox αρκεί· σε παραγωγή η αποτυχία ξαναδοκιμάζεται από τη σύνοψη.
      if (!config.demoMode) throw err;
    }
  } else if (!config.demoMode) {
    throw new Error('Δεν έχει οριστεί SMTP_URL: τα email δεν μπορούν να σταλούν.');
  }
  await client.query(
    `INSERT INTO outbound_emails (kind, institution_id, to_email, cc, subject, html, text, delivered, error)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [mail.kind, mail.institutionId ?? null, mail.to, mail.cc ?? [], mail.subject, mail.html, mail.text, delivered, error],
  );
  return { delivered };
}

// Ασφαλές HTML από κείμενο χρήστη.
export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Ώρα Αθήνας για τα email (στη βάση όλα UTC).
export const athens = (d, opts = {}) =>
  new Date(d).toLocaleString('el-GR', { timeZone: 'Europe/Athens', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', ...opts });

// Κοινό σκελετό HTML για όλα τα email: σημασιολογικό, χωρίς εικόνες, αναγνώσιμο από αναγνώστες οθόνης.
export function layout(title, bodyHtml, footerHtml = '', lang = 'el') {
  return `<!doctype html>
<html lang="${lang === 'en' ? 'en' : 'el'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>${esc(title)}</title></head>
<body style="margin:0;padding:24px;background:#f3f4f6;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;font-size:16px;line-height:1.5;color:#111827">
<main style="max-width:640px;margin:0 auto;background:#fff;border-radius:12px;padding:24px">
<h1 style="font-size:22px;margin:0 0 16px">${esc(title)}</h1>
${bodyHtml}
</main>
<footer style="max-width:640px;margin:16px auto 0;color:#4B5563;font-size:14px">${footerHtml}</footer>
</body></html>`;
}

export const button = (href, label, primary = false) =>
  `<a href="${esc(href)}" style="display:inline-block;margin:4px 8px 4px 0;padding:10px 16px;border-radius:8px;text-decoration:underline;font-weight:700;${
    primary ? 'background:#1D4ED8;color:#fff' : 'background:#fff;color:#1D4ED8;border:2px solid #1D4ED8'
  }">${esc(label)}</a>`;
