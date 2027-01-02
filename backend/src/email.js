const RESEND_ENDPOINT = 'https://api.resend.com/emails';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isEmailConfigured(config) {
  return Boolean(config?.resendApiKey && config?.emailFrom);
}

export function buildResetUrl(appOrigin, token) {
  const origin = String(appOrigin || '').replace(/\/+$/, '');
  return `${origin}/reset-password?token=${encodeURIComponent(token)}`;
}

export function buildPasswordResetEmail({
  name,
  email,
  resetUrl,
  appOrigin,
  expiresInMinutes,
}) {
  const siteUrl = String(appOrigin || '').replace(/\/+$/, '');
  const greeting = name ? `Hi ${name},` : 'Hi there,';
  const minutesLabel = `${expiresInMinutes} ${expiresInMinutes === 1 ? 'minute' : 'minutes'}`;
  const safeGreeting = escapeHtml(greeting);
  const safeEmail = escapeHtml(email);
  const safeResetUrl = escapeHtml(resetUrl);
  const safeSiteUrl = escapeHtml(siteUrl);
  const safeMinutes = escapeHtml(minutesLabel);

  const subject = 'Reset your MovieTown password';

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="dark light" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#050507;color:#f4f4f5;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">
      Reset your MovieTown password. This link expires in ${safeMinutes} and can only be used once.
    </div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#050507;padding:28px 14px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background-color:#0e0e16;border:1px solid #232336;border-radius:16px;overflow:hidden;">
            <tr>
              <td style="padding:28px 32px 0 32px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td style="font-size:13px;font-weight:800;letter-spacing:0.22em;text-transform:uppercase;color:#f2b84b;">
                      &#9654;&nbsp; MovieTown
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:18px 32px 0 32px;">
                <div style="height:2px;background-color:#f2b84b;width:52px;border-radius:2px;"></div>
                <h1 style="margin:18px 0 0 0;font-size:30px;line-height:1.15;letter-spacing:0.02em;font-weight:800;color:#ffffff;">
                  Reset your password
                </h1>
                <p style="margin:16px 0 0 0;font-size:15px;line-height:1.65;color:#d4d4d8;">
                  ${safeGreeting}
                </p>
                <p style="margin:10px 0 0 0;font-size:15px;line-height:1.65;color:#d4d4d8;">
                  We received a request to reset the password for your MovieTown account
                  (<strong style="color:#ffffff;">${safeEmail}</strong>). Click the button below to choose a new password.
                </p>
              </td>
            </tr>
            <tr>
              <td align="left" style="padding:24px 32px 0 32px;">
                <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td align="center" bgcolor="#f2b84b" style="border-radius:999px;">
                      <a href="${safeResetUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:14px 30px;font-size:15px;font-weight:700;line-height:1.2;color:#050507;text-decoration:none;border-radius:999px;">
                        Reset Password
                      </a>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:20px 32px 0 32px;">
                <div style="padding:12px 14px;border:1px solid rgba(242,184,75,0.28);background-color:rgba(242,184,75,0.08);border-radius:10px;font-size:13px;line-height:1.6;color:#fbe29b;">
                  This link expires in <strong>${safeMinutes}</strong> and can only be used once.
                </div>
              </td>
            </tr>
            <tr>
              <td style="padding:18px 32px 0 32px;">
                <p style="margin:0;font-size:12px;line-height:1.6;color:#a1a1aa;">
                  If the button does not work, copy and paste this link into your browser:
                </p>
                <p style="margin:6px 0 0 0;font-size:12px;line-height:1.6;word-break:break-all;">
                  <a href="${safeResetUrl}" target="_blank" rel="noopener noreferrer" style="color:#f7cd6c;">${safeResetUrl}</a>
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:24px 32px 0 32px;">
                <div style="height:1px;background-color:#232336;"></div>
                <p style="margin:18px 0 0 0;font-size:13px;line-height:1.65;color:#a1a1aa;">
                  <strong style="color:#e4e4e7;">If you did not request this</strong>, you can safely ignore this email.
                  Your password will not change unless you use the link above. If you are concerned about your account,
                  you can request a new reset link from MovieTown.
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:22px 32px 28px 32px;">
                <p style="margin:0;font-size:12px;line-height:1.6;color:#71717a;">
                  For your security, MovieTown will never ask for your password by email. Never share this reset link with anyone.
                </p>
                <p style="margin:10px 0 0 0;font-size:12px;line-height:1.6;color:#71717a;">
                  <a href="${safeSiteUrl}" target="_blank" rel="noopener noreferrer" style="color:#f2b84b;text-decoration:none;">MovieTown</a>
                  &nbsp;&middot;&nbsp; Movies &amp; TV discovery
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = `${greeting}

We received a request to reset the password for your MovieTown account (${email}).

Open this link to choose a new password:
${resetUrl}

This link expires in ${minutesLabel} and can only be used once.

If you did not request a password reset, you can safely ignore this email. Your password will not change unless you use the link above.

For your security, MovieTown will never ask for your password by email. Never share this reset link with anyone.

MovieTown - Movies & TV discovery
${siteUrl}`;

  return { subject, html, text };
}

/**
 * Sends a transactional email through the Resend HTTP API. Throws on failure
 * with only the provider status attached (never the message payload, which
 * contains the reset link/token).
 */
export async function sendEmail(config, { to, subject, html, text }) {
  if (!isEmailConfigured(config)) {
    const error = new Error('Email delivery is not configured.');
    error.code = 'EMAIL_NOT_CONFIGURED';
    throw error;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.emailTimeoutMs || 10000);
  try {
    const payload = {
      from: config.emailFrom,
      to: [to],
      subject,
      html,
      text,
    };
    if (config.emailReplyTo) payload.reply_to = config.emailReplyTo;

    const response = await fetch(RESEND_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!response.ok) {
      const error = new Error(`Email provider rejected the request (${response.status}).`);
      error.providerStatus = response.status;
      throw error;
    }
    try {
      return await response.json();
    } catch {
      return { ok: true };
    }
  } finally {
    clearTimeout(timer);
  }
}

export async function sendPasswordResetEmail(config, {
  to,
  name,
  token,
  expiresInMinutes,
}) {
  const resetUrl = buildResetUrl(config.appOrigin, token);
  const message = buildPasswordResetEmail({
    name,
    email: to,
    resetUrl,
    appOrigin: config.appOrigin,
    expiresInMinutes,
  });
  return sendEmail(config, { to, ...message });
}
