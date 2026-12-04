export interface GmailMessageHeader {
  name: string;
  value: string;
}

export interface GmailLabel {
  id: string;
  name: string;
  type?: string;
}

export interface GmailMessageSummary {
  id: string;
  threadId: string;
  snippet: string;
  labelIds: string[];
  subject: string;
  from: string;
  to: string;
  date: string;
  bodyText: string;
}

const GMAIL_BASE = 'https://gmail.googleapis.com/gmail/v1/users/me';

async function gmailFetch<T>(
  accessToken: string,
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('Authorization', `Bearer ${accessToken}`);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${GMAIL_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let message = `Gmail API error (${res.status})`;
    try {
      const errData = (await res.json()) as { error?: { message?: string } };
      if (errData?.error?.message) {
        message = errData.error.message;
      }
    } catch {
      // ignore parse failure
    }
    if (res.status === 401) {
      throw new Error('Your Gmail session expired. Please click "Sign in with Google" to reconnect.');
    }
    throw new Error(message);
  }

  if (res.status === 204) {
    return {} as T;
  }

  return (await res.json()) as T;
}

function decodeBase64Url(encoded: string): string {
  try {
    const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
    const pad = base64.length % 4 === 0 ? '' : '='.repeat(4 - (base64.length % 4));
    const binary = atob(base64 + pad);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  } catch {
    return '';
  }
}

function encodeBase64UrlBytes(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function uint8ToBase64Lines(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  const b64 = btoa(binary);
  return b64.match(/.{1,76}/g)?.join('\r\n') || b64;
}

interface GmailPayloadPart {
  mimeType?: string;
  body?: { data?: string };
  parts?: GmailPayloadPart[];
  headers?: GmailMessageHeader[];
}

function extractPlainTextBody(payload?: GmailPayloadPart): string {
  if (!payload) return '';
  if (payload.mimeType === 'text/plain' && payload.body?.data) {
    return decodeBase64Url(payload.body.data);
  }
  if (payload.parts && payload.parts.length > 0) {
    for (const part of payload.parts) {
      if (part.mimeType === 'text/plain' && part.body?.data) {
        return decodeBase64Url(part.body.data);
      }
    }
    for (const part of payload.parts) {
      const nested = extractPlainTextBody(part);
      if (nested) return nested;
    }
  }
  if (payload.mimeType === 'text/html' && payload.body?.data) {
    const html = decodeBase64Url(payload.body.data);
    return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  }
  if (payload.body?.data) {
    return decodeBase64Url(payload.body.data);
  }
  return '';
}

function getHeader(headers: GmailMessageHeader[] | undefined, name: string): string {
  const found = headers?.find((h) => h.name.toLowerCase() === name.toLowerCase());
  return found?.value || '';
}

export async function listGmailLabels(accessToken: string): Promise<GmailLabel[]> {
  const res = await gmailFetch<{ labels?: GmailLabel[] }>(accessToken, '/labels');
  return res.labels || [];
}

export async function listGmailMessages(
  accessToken: string,
  params: { query?: string; labelId?: string; maxResults?: number } = {},
): Promise<GmailMessageSummary[]> {
  const sp = new URLSearchParams();
  sp.set('maxResults', String(params.maxResults || 15));
  if (params.query?.trim()) sp.set('q', params.query.trim());
  if (params.labelId && params.labelId !== 'ALL') sp.set('labelIds', params.labelId);

  const listRes = await gmailFetch<{ messages?: Array<{ id: string; threadId: string }> }>(
    accessToken,
    `/messages?${sp.toString()}`,
  );

  const items = listRes.messages || [];
  if (items.length === 0) return [];

  const details = await Promise.all(
    items.map((item) =>
      gmailFetch<{
        id: string;
        threadId: string;
        snippet?: string;
        labelIds?: string[];
        payload?: GmailPayloadPart;
      }>(accessToken, `/messages/${encodeURIComponent(item.id)}?format=full`),
    ),
  );

  return details.map((msg) => ({
    id: msg.id,
    threadId: msg.threadId,
    snippet: msg.snippet || '',
    labelIds: msg.labelIds || [],
    subject: getHeader(msg.payload?.headers, 'Subject') || '(No Subject)',
    from: getHeader(msg.payload?.headers, 'From') || 'Unknown Sender',
    to: getHeader(msg.payload?.headers, 'To') || '',
    date: getHeader(msg.payload?.headers, 'Date') || '',
    bodyText: extractPlainTextBody(msg.payload) || msg.snippet || '',
  }));
}

function sanitizeHeaderValue(val: string): string {
  return val.replace(/[\r\n]+/g, ' ').trim();
}

export function buildRawEmail(params: {
  to: string;
  subject: string;
  body: string;
  attachment?: { filename: string; mimeType: string; bytes: Uint8Array } | null;
}): string {
  const safeTo = sanitizeHeaderValue(params.to);
  const safeSubject = sanitizeHeaderValue(params.subject);

  if (!params.attachment) {
    const plain = [
      `To: ${safeTo}`,
      `Subject: ${safeSubject}`,
      'MIME-Version: 1.0',
      'Content-Type: text/plain; charset="UTF-8"',
      '',
      params.body,
    ].join('\r\n');
    return encodeBase64UrlBytes(new TextEncoder().encode(plain));
  }

  const boundary = `aicv_boundary_${Date.now()}_${Math.random().toString(16).slice(2)}`;
  const safeFileName = sanitizeHeaderValue(params.attachment.filename).replace(/"/g, '');
  const attachmentB64 = uint8ToBase64Lines(params.attachment.bytes);

  const multipart = [
    `To: ${safeTo}`,
    `Subject: ${safeSubject}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 7bit',
    '',
    params.body,
    '',
    `--${boundary}`,
    `Content-Type: ${params.attachment.mimeType}; name="${safeFileName}"`,
    `Content-Disposition: attachment; filename="${safeFileName}"`,
    'Content-Transfer-Encoding: base64',
    '',
    attachmentB64,
    '',
    `--${boundary}--`,
  ].join('\r\n');

  return encodeBase64UrlBytes(new TextEncoder().encode(multipart));
}

export async function sendGmailMessage(
  accessToken: string,
  params: {
    to: string;
    subject: string;
    body: string;
    threadId?: string;
    attachment?: { filename: string; mimeType: string; bytes: Uint8Array } | null;
  },
): Promise<{ id: string; threadId: string }> {
  const raw = buildRawEmail(params);
  return gmailFetch(accessToken, '/messages/send', {
    method: 'POST',
    body: JSON.stringify({
      raw,
      ...(params.threadId ? { threadId: params.threadId } : {}),
    }),
  });
}

export async function saveGmailDraft(
  accessToken: string,
  params: {
    to: string;
    subject: string;
    body: string;
    attachment?: { filename: string; mimeType: string; bytes: Uint8Array } | null;
  },
): Promise<{ id: string }> {
  const raw = buildRawEmail(params);
  return gmailFetch(accessToken, '/drafts', {
    method: 'POST',
    body: JSON.stringify({ message: { raw } }),
  });
}

export async function trashGmailMessage(accessToken: string, messageId: string): Promise<void> {
  await gmailFetch(accessToken, `/messages/${encodeURIComponent(messageId)}/trash`, {
    method: 'POST',
  });
}
