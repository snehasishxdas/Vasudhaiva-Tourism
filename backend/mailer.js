import nodemailer from 'nodemailer';

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;
  const host = process.env.SMTP_HOST || 'smtp.gmail.com';
  const port = Number(process.env.SMTP_PORT || 465);
  const secure = process.env.SMTP_SECURE !== 'false';
  const user = process.env.SMTP_USER || '';
  const pass = String(process.env.SMTP_PASS || '').replace(/\s+/g, '');

  if (!user || !pass) return null;

  transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    pool: true,
    maxConnections: 3,
    maxMessages: 50,
    auth: { user, pass },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
  return transporter;
}

export function isSmtpConfigured() {
  return Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);
}

export function formatIST(date = new Date()) {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    }).format(date) + ' IST';
  } catch {
    return new Date(date).toISOString();
  }
}

function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function nl2br(value) {
  return esc(value).replace(/\r?\n/g, '<br>');
}

function getBaseUrl() {
  const configured = (process.env.BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');
  return configured;
}

function getActivityEmail() {
  return process.env.ADMIN_ACTIVITY_EMAIL || 'tourismvasudhaiva@gmail.com';
}

function getContactNotifyEmails() {
  const raw = process.env.CONTACT_NOTIFY_EMAILS || 'tourismvasudhaiva@gmail.com,info@vasudhaivatourism.com';
  return raw.split(',').map(s => s.trim()).filter(Boolean);
}

function buildEmailShell({ badge, badgeColor = '#ff7817', title, subtitle, bodyHtml, footerNote }) {
  const baseUrl = getBaseUrl();
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#070b11;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#e7ecf2;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#070b11;padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:640px;background-color:#101722;border:1px solid #243042;border-radius:18px;overflow:hidden;box-shadow:0 20px 50px rgba(0,0,0,0.45);">
          <!-- Top Accent Bar -->
          <tr>
            <td style="height:4px;background:linear-gradient(90deg,#ff7817,#ffb067,#1ea2e6);font-size:0;line-height:0;">&nbsp;</td>
          </tr>
          <!-- Header -->
          <tr>
            <td style="padding:26px 32px 22px;background:radial-gradient(circle at 88% 12%,rgba(255,120,23,0.18),transparent 46%),#0c121b;border-bottom:1px solid #1e293b;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td valign="middle">
                    <div style="font-family:Georgia,'Times New Roman',serif;font-size:21px;font-weight:700;color:#ffffff;letter-spacing:0.4px;">
                      Vasudhaiva<sup style="font-size:10px;color:#ff8a24;margin-left:2px;">&reg;</sup>
                    </div>
                    <div style="font-size:9px;font-weight:700;letter-spacing:2.4px;color:#94a3b8;text-transform:uppercase;margin-top:3px;">
                      Tourism Pvt. Ltd.
                    </div>
                  </td>
                  <td align="right" valign="middle">
                    <span style="display:inline-block;padding:6px 12px;border-radius:999px;background-color:${esc(badgeColor)}22;border:1px solid ${esc(badgeColor)}66;color:${esc(badgeColor)};font-size:10px;font-weight:800;letter-spacing:1.3px;text-transform:uppercase;">
                      ${esc(badge)}
                    </span>
                  </td>
                </tr>
              </table>
              <h1 style="margin:22px 0 6px;font-size:24px;line-height:1.25;font-weight:800;color:#f8fafc;letter-spacing:-0.2px;">
                ${esc(title)}
              </h1>
              ${subtitle ? `<p style="margin:0;font-size:13px;line-height:1.55;color:#9da9b8;">${esc(subtitle)}</p>` : ''}
            </td>
          </tr>
          <!-- Body -->
          <tr>
            <td style="padding:26px 32px 28px;">
              ${bodyHtml}
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="padding:18px 32px;background-color:#0b1018;border-top:1px solid #1e293b;">
              <p style="margin:0 0 6px;font-size:11px;line-height:1.5;color:#7e8da0;">
                ${esc(footerNote || 'Automated notification from Vasudhaiva Tourism Pvt. Ltd.')}
              </p>
              <p style="margin:0;font-size:10px;color:#556578;letter-spacing:0.6px;">
                &copy; ${new Date().getFullYear()} Vasudhaiva&reg; Tourism Pvt. Ltd. &middot; Est. 2018 &middot;
                <a href="${esc(baseUrl)}" style="color:#ff8a24;text-decoration:none;">Visit Website</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function detailsTableHtml(rows) {
  const validRows = (rows || []).filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '');
  if (!validRows.length) return '';
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:18px 0 0;border:1px solid #223044;border-radius:12px;overflow:hidden;background-color:#0b111a;">
    ${validRows.map(([label, value], i) => `
      <tr>
        <td style="padding:10px 14px;width:34%;font-size:11px;font-weight:700;letter-spacing:0.7px;text-transform:uppercase;color:#8fa0b5;border-bottom:${i === validRows.length - 1 ? '0' : '1px solid #1b2636'};vertical-align:top;">
          ${esc(label)}
        </td>
        <td style="padding:10px 14px;font-size:13px;line-height:1.5;color:#f1f5f9;border-bottom:${i === validRows.length - 1 ? '0' : '1px solid #1b2636'};word-break:break-word;">
          ${nl2br(value)}
        </td>
      </tr>`).join('')}
  </table>`;
}

export async function verifySmtp() {
  const tx = getTransporter();
  if (!tx) return { ok: false, error: 'SMTP credentials not configured.' };
  await tx.verify();
  return { ok: true, user: process.env.SMTP_USER };
}

/**
 * Send admin panel activity alert strictly to ADMIN_ACTIVITY_EMAIL (tourismvasudhaiva@gmail.com).
 * Non-blocking when called via notifyAdminActivity().
 */
export async function sendAdminActivityEmail({ action, category = 'Activity', severity = 'info', summary, details = [], ip = '' }) {
  const tx = getTransporter();
  if (!tx) return false;
  const to = getActivityEmail();
  const timestamp = formatIST();
  const badgeColors = {
    info: '#38bdf8',
    success: '#34d399',
    warning: '#f59e0b',
    danger: '#f87171',
    login: '#ff8a24',
  };
  const badgeColor = badgeColors[severity] || '#ff8a24';

  const bodyHtml = `
    <p style="margin:0 0 14px;font-size:14px;line-height:1.65;color:#d6dee8;">
      ${nl2br(summary || action)}
    </p>
    ${detailsTableHtml([
      ['Action', action],
      ['Section', category],
      ['Timestamp', timestamp],
      ...(ip ? [['Client IP', ip]] : []),
      ...details,
    ])}
    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:22px 0 0;">
      <tr>
        <td>
          <a href="${esc(getBaseUrl())}/admin/" style="display:inline-block;padding:11px 20px;border-radius:999px;background-color:#ff7817;color:#0f141a;font-size:12px;font-weight:800;letter-spacing:0.8px;text-transform:uppercase;text-decoration:none;">
            Open Admin Panel &rarr;
          </a>
        </td>
      </tr>
    </table>
  `;

  const html = buildEmailShell({
    badge: category,
    badgeColor,
    title: action,
    subtitle: `Recorded on ${timestamp}`,
    bodyHtml,
    footerNote: `Security & activity audit log delivered exclusively to ${to}.`,
  });

  const text = [
    `Vasudhaiva Tourism Pvt. Ltd. — Admin Activity Alert`,
    `Action: ${action}`,
    `Section: ${category}`,
    `Time: ${timestamp}`,
    ip ? `Client IP: ${ip}` : '',
    '',
    summary || '',
    '',
    ...details.map(([k, v]) => `${k}: ${v}`),
  ].filter(Boolean).join('\n');

  await tx.sendMail({
    from: `"Vasudhaiva Tourism Admin" <${process.env.SMTP_USER}>`,
    to,
    subject: `[Admin · ${category}] ${action} — ${timestamp}`,
    text,
    html,
  });
  return true;
}

/** Fire-and-forget wrapper so admin API responses remain super fast. */
export function notifyAdminActivity(payload) {
  if (!isSmtpConfigured()) return;
  setImmediate(() => {
    sendAdminActivityEmail(payload).catch(error => {
      console.error('[SMTP] Activity email failed:', error.message);
    });
  });
}

/**
 * Send rich new customer enquiry notification to BOTH tourismvasudhaiva@gmail.com AND info@vasudhaivatourism.com.
 */
export async function sendNewContactNotification({ id, name, email, phone, message }) {
  const tx = getTransporter();
  if (!tx) return false;
  const recipients = getContactNotifyEmails();
  const timestamp = formatIST();
  const baseUrl = getBaseUrl();

  const bodyHtml = `
    <p style="margin:0 0 16px;font-size:14px;line-height:1.65;color:#d6dee8;">
      A new traveller has just reached out through the <strong>Vasudhaiva Tourism Pvt. Ltd.</strong> website.
      You can reply directly from the Admin Panel (sent from <strong style="color:#ff8a24;">tourismvasudhaiva@gmail.com</strong>) or click reply below.
    </p>
    <!-- Customer Card -->
    <div style="margin:0 0 16px;padding:18px 20px;border:1px solid #ff781755;border-radius:14px;background:linear-gradient(135deg,rgba(255,120,23,0.12),rgba(17,24,35,0.9));">
      <div style="font-size:10px;font-weight:800;letter-spacing:1.6px;text-transform:uppercase;color:#ff9b4d;margin-bottom:6px;">
        Traveller Enquiry #${esc(id || 'NEW')}
      </div>
      <div style="font-size:20px;font-weight:800;color:#ffffff;margin-bottom:4px;">${esc(name)}</div>
      <div style="font-size:13px;color:#cbd5e1;">
        <a href="mailto:${esc(email)}" style="color:#ff9b4d;text-decoration:none;font-weight:600;">${esc(email)}</a>
        ${phone ? ` &nbsp;&middot;&nbsp; <a href="tel:${esc(phone.replace(/[^\d+]/g, ''))}" style="color:#cbd5e1;text-decoration:none;">${esc(phone)}</a>` : ''}
      </div>
    </div>
    <!-- Message Body -->
    <div style="margin:0 0 18px;padding:18px 20px;border:1px solid #223044;border-radius:12px;background-color:#0b111a;">
      <div style="font-size:10px;font-weight:800;letter-spacing:1.4px;text-transform:uppercase;color:#8fa0b5;margin-bottom:8px;">
        Message
      </div>
      <div style="font-size:14px;line-height:1.7;color:#f1f5f9;">
        ${nl2br(message)}
      </div>
    </div>
    ${detailsTableHtml([
      ['Status', 'Unread — awaiting response'],
      ['Received', timestamp],
      ['Traveller Email', email],
      ['Phone / WhatsApp', phone || 'Not provided'],
    ])}
    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:24px 0 0;">
      <tr>
        <td style="padding-right:10px;">
          <a href="${esc(baseUrl)}/admin/" style="display:inline-block;padding:12px 22px;border-radius:999px;background-color:#ff7817;color:#0f141a;font-size:12px;font-weight:800;letter-spacing:0.8px;text-transform:uppercase;text-decoration:none;">
            Reply in Admin Panel &rarr;
          </a>
        </td>
        <td>
          <a href="mailto:${esc(email)}?subject=${encodeURIComponent(`Re: Your Enquiry — Vasudhaiva Tourism Pvt. Ltd.`)}" style="display:inline-block;padding:12px 20px;border-radius:999px;border:1px solid #334155;color:#e2e8f0;font-size:12px;font-weight:700;letter-spacing:0.6px;text-transform:uppercase;text-decoration:none;">
            Email Traveller
          </a>
        </td>
      </tr>
    </table>
  `;

  const html = buildEmailShell({
    badge: 'New Enquiry',
    badgeColor: '#ff8a24',
    title: `New message from ${name}`,
    subtitle: `Received ${timestamp}`,
    bodyHtml,
    footerNote: `Delivered to ${recipients.join(' and ')} because a new contact enquiry arrived on Vasudhaiva Tourism Pvt. Ltd.`,
  });

  const text = [
    `New Contact Enquiry — Vasudhaiva Tourism Pvt. Ltd.`,
    `Enquiry ID: #${id || 'NEW'}`,
    `Received: ${timestamp}`,
    `Name: ${name}`,
    `Email: ${email}`,
    `Phone: ${phone || 'Not provided'}`,
    '',
    'Message:',
    message,
    '',
    `Open Admin Panel to reply: ${baseUrl}/admin/`,
  ].join('\n');

  await tx.sendMail({
    from: `"Vasudhaiva Tourism Enquiries" <${process.env.SMTP_USER}>`,
    to: recipients.join(', '),
    replyTo: email,
    subject: `✨ New Enquiry from ${name} — Vasudhaiva Tourism Pvt. Ltd.`,
    text,
    html,
  });
  return true;
}

export function notifyNewContact(payload) {
  if (!isSmtpConfigured()) return;
  setImmediate(() => {
    sendNewContactNotification(payload).catch(error => {
      console.error('[SMTP] Contact notification email failed:', error.message);
    });
  });
}

/**
 * Send branded reply from tourismvasudhaiva@gmail.com straight to the customer.
 */
export async function sendCustomerReplyEmail({ toEmail, toName, subject, replyMessage, originalMessage }) {
  const tx = getTransporter();
  if (!tx) throw new Error('SMTP is not configured on the server.');
  const timestamp = formatIST();

  const bodyHtml = `
    <p style="margin:0 0 14px;font-size:15px;line-height:1.65;color:#f1f5f9;">
      Namaste <strong>${esc(toName || 'Traveller')}</strong>,
    </p>
    <div style="margin:0 0 22px;font-size:14px;line-height:1.8;color:#dbe3ec;">
      ${nl2br(replyMessage)}
    </div>
    <div style="margin:0 0 20px;padding:16px 18px;border-left:3px solid #ff7817;background-color:#0b111a;border-radius:0 10px 10px 0;">
      <div style="font-size:10px;font-weight:800;letter-spacing:1.3px;text-transform:uppercase;color:#8fa0b5;margin-bottom:6px;">
        Your Original Message
      </div>
      <div style="font-size:12.5px;line-height:1.65;color:#9da9b8;">
        ${nl2br(originalMessage)}
      </div>
    </div>
    <p style="margin:0;font-size:13px;line-height:1.7;color:#aeb9c5;">
      Warm regards,<br>
      <strong style="color:#ffffff;">Team Vasudhaiva&reg; Tourism Pvt. Ltd.</strong><br>
      <span style="color:#8fa0b5;font-size:12px;">The World Is One Family &middot; Est. 2018</span><br>
      <a href="mailto:info@vasudhaivatourism.com" style="color:#ff9b4d;text-decoration:none;font-size:12px;">info@vasudhaivatourism.com</a>
      &nbsp;&middot;&nbsp;
      <span style="color:#cbd5e1;font-size:12px;">+91 8584071770</span>
    </p>
  `;

  const html = buildEmailShell({
    badge: 'Reply',
    badgeColor: '#34d399',
    title: subject,
    subtitle: `Sent by Vasudhaiva Tourism Pvt. Ltd. · ${timestamp}`,
    bodyHtml,
    footerNote: `You are receiving this email because you contacted Vasudhaiva Tourism Pvt. Ltd. Feel free to reply directly to this message.`,
  });

  const text = [
    `Namaste ${toName || 'Traveller'},`,
    '',
    replyMessage,
    '',
    '---',
    'Your original message:',
    originalMessage,
    '',
    'Warm regards,',
    'Team Vasudhaiva Tourism Pvt. Ltd.',
    'info@vasudhaivatourism.com | +91 8584071770',
  ].join('\n');

  await tx.sendMail({
    from: `"Vasudhaiva Tourism Pvt. Ltd." <${process.env.SMTP_USER}>`,
    to: toEmail,
    replyTo: process.env.SMTP_USER,
    subject,
    text,
    html,
  });
  return true;
}
