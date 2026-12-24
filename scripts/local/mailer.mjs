import {mkdirSync, writeFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {join} from 'node:path';

export function normalizeOrigin(value) {
  const raw = String(value || '').trim();
  if (!raw) return 'http://localhost';
  try {
    const url = new URL(raw);
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Unsupported protocol');
    return url.origin;
  } catch {
    throw new Error('MERITLANE_PUBLIC_ORIGIN must be an absolute http(s) URL');
  }
}

function messageForVerification(message, publicOrigin) {
  const token = String(message.deliveryToken || '');
  const kind = String(message.kind || 'verification');
  if (kind === 'membership') {
    return {
      subject: 'You have been invited to a MeritLane organisation',
      text: [
        'You have been invited to join an organisation on MeritLane.',
        '',
        'Invitation code: ' + token,
        '',
        'Sign in at ' + publicOrigin + '/ with this email address, then open ' + publicOrigin + '/company/settings to continue.',
        '',
        'If you were not expecting this invitation, you can ignore this email.',
      ].join('\n'),
    };
  }
  return {
    subject: 'Your MeritLane verification code',
    text: [
      'Your MeritLane verification code is:',
      '',
      token,
      '',
      'Enter this code at ' + publicOrigin + '/ to sign in or create your account.',
      'This code expires in 15 minutes and can be used once.',
      '',
      'If you did not request this code, you can ignore this email.',
    ].join('\n'),
  };
}

export function createFileMailer(dir) {
  mkdirSync(dir, {recursive: true, mode: 0o700});
  return {
    mode: 'local-file-test-adapter',
    async send(message) {
      writeFileSync(join(dir, randomUUID() + '.json'), JSON.stringify(message, null, 2), {mode: 0o600});
    },
  };
}

export function createResendMailer({apiKey, from, publicOrigin, apiBaseUrl = 'https://api.resend.com', fetchImpl = fetch}) {
  if (!apiKey) throw new Error('RESEND_API_KEY is required for Resend email delivery');
  if (!from) throw new Error('MERITLANE_MAIL_FROM is required for Resend email delivery');
  const origin = normalizeOrigin(publicOrigin);
  const endpoint = String(apiBaseUrl).replace(/\/+$/, '') + '/emails';
  return {
    mode: 'resend',
    async send(message) {
      if (!message?.email) throw new Error('Email recipient missing');
      const content = messageForVerification(message, origin);
      const response = await fetchImpl(endpoint, {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(15000),
        headers: {
          authorization: 'Bearer ' + apiKey,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to: [message.email],
          subject: content.subject,
          text: content.text,
        }),
      });
      if (!response.ok) {
        throw new Error('Email delivery failed (provider status ' + response.status + ')');
      }
      return {id: null};
    },
  };
}

export function createBrevoMailer({apiKey, from, publicOrigin, fetchImpl = fetch}) {
  if (!apiKey?.trim()) throw Error('BREVO_API_KEY is required');
  const match = /^([^<>\r\n]+?)\s*<([^<>]+)>$/.exec(from || '');
  const email = (match?.[2] || from || '').trim();
  if (!/^[^\s<>@,]+@[^\s<>@,]+\.[^\s<>@,]+$/.test(email)) throw Error('Invalid MERITLANE_MAIL_FROM');
  const origin = normalizeOrigin(publicOrigin);
  if (!origin.startsWith('https://') || origin !== publicOrigin.replace(/\/$/, '')) {
    throw Error('Brevo requires a canonical HTTPS origin without credentials, path or query');
  }
  const sender = {email, ...(match ? {name: match[1].trim()} : {})};
  return {
    mode: 'brevo',
    async send(message) {
      if (!message?.email) throw Error('Email recipient missing');
      const {subject, text} = messageForVerification(message, origin);
      let response;
      try {
        response = await fetchImpl('https://api.brevo.com/v3/smtp/email', {
          method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000),
          headers: {'api-key': apiKey.trim(), 'content-type': 'application/json'},
          body: JSON.stringify({sender, to: [{email: message.email}], subject, textContent: text}),
        });
      } catch {
        throw Error('Email delivery could not be confirmed. Check your inbox before retrying.');
      }
      if (response.status !== 201) throw Error('Email delivery failed (provider status ' + response.status + ')');
      if (!(await response.json().catch(() => null))?.messageId) throw Error('Email acceptance not confirmed');
    },
  };
}

export function createMailer({env = process.env, dataDir}) {
  const production = env.NODE_ENV === 'production';
  const mode = String(env.MERITLANE_MAIL_MODE || '').trim().toLowerCase();
  if (['local-file', 'file', 'local'].includes(mode)) {
    if (production) throw new Error('Local file email adapter is not allowed when NODE_ENV=production');
    return createFileMailer(join(dataDir, 'mail'));
  }
  if (mode === 'none') return null;
  if (mode === 'brevo') {
    if (!env.MERITLANE_PUBLIC_ORIGIN) throw Error('Set MERITLANE_PUBLIC_ORIGIN for Brevo');
    return createBrevoMailer({apiKey:env.BREVO_API_KEY, from:env.MERITLANE_MAIL_FROM, publicOrigin:env.MERITLANE_PUBLIC_ORIGIN});
  }
  if (mode === 'resend' || (!mode && env.RESEND_API_KEY)) {
    const publicOrigin = env.MERITLANE_PUBLIC_ORIGIN || (env.RAILWAY_PUBLIC_DOMAIN ? 'https://' + env.RAILWAY_PUBLIC_DOMAIN : 'http://localhost');
    return createResendMailer({
      apiKey: env.RESEND_API_KEY,
      from: env.MERITLANE_MAIL_FROM,
      publicOrigin,
      apiBaseUrl: env.MERITLANE_RESEND_API_URL || 'https://api.resend.com',
    });
  }
  if (mode) throw new Error('Unsupported MERITLANE_MAIL_MODE');
  if (!production) return createFileMailer(join(dataDir, 'mail'));
  // Production starts without a mail provider so the public website and health endpoint remain available.
  // Sign-in/invitation requests fail honestly until a provider is configured.
  return null;
}
