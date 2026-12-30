import { getEnv } from './config.js';

const env = getEnv;

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[char]));
}

export async function sendPasswordOtp({ email, name, otp }) {
  const config = env();
  if (config.RESEND_API_KEY) {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: config.EMAIL_FROM || 'MovieTown <no-reply@movietown.local>',
        to: [email],
        subject: 'Your MovieTown password reset code',
        html: `<div style="font-family:sans-serif;background:#08090b;color:#fff;padding:32px"><h1 style="color:#f43f5e">MovieTown</h1><p>Hi ${escapeHtml(name)},</p><p>Your password reset code is:</p><h2 style="letter-spacing:8px">${otp}</h2><p>This code expires in 10 minutes. If you did not request it, you can ignore this email.</p></div>`,
      }),
    });
    if (!response.ok) throw new Error(`Email provider returned ${response.status}`);
    return { delivered: true };
  }
  // Local development explicitly exposes the OTP so the flow can be tested without email.
  if (config.NODE_ENV !== 'production') {
    return { delivered: false, devOtp: otp };
  }
  throw new Error('Email delivery is not configured. Set RESEND_API_KEY and EMAIL_FROM.');
}
