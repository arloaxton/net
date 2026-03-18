import { ImapFlow } from 'imapflow';
import { simpleParser } from 'mailparser';

interface GmailSearchResult {
  code: string | null;
  subject: string | null;
}

function extractOtp(text: string): string | null {
  // Priority: look for digits near OTP-related keywords
  const contextPatterns = [
    /(?:verification|security|login|access|confirm(?:ation)?|code|kode|otp)\D{0,20}(\d{4,8})/gi,
    /(\d{4,8})\D{0,20}(?:verification|security|login|access|confirm(?:ation)?|code|kode|otp)/gi,
    /\b(\d{4,8})\b/g,
  ];

  for (const pattern of contextPatterns) {
    const matches = [...text.matchAll(pattern)];
    if (matches.length > 0) {
      // Prefer matches from the first two priority patterns
      const candidate = matches[0][1];
      if (candidate) return candidate;
    }
  }

  return null;
}

function maskOtp(code: string): string {
  if (code.length <= 2) return '**';
  return '*'.repeat(code.length - 2) + code.slice(-2);
}

export async function fetchNetflixOtp(): Promise<{ code: string; masked: string } | null> {
  const gmailUser = process.env.GMAIL_USER;
  const gmailPassword = process.env.GMAIL_APP_PASSWORD;
  const netflixSender = process.env.NETFLIX_SENDER || 'info@account.netflix.com';
  const lookbackMinutes = parseInt(process.env.OTP_LOOKBACK_MINUTES || '5', 10);

  if (!gmailUser || !gmailPassword) {
    throw new Error('Gmail credentials not configured');
  }

  const client = new ImapFlow({
    host: 'imap.gmail.com',
    port: 993,
    secure: true,
    auth: {
      user: gmailUser,
      pass: gmailPassword,
    },
    logger: false,
  });

  try {
    await client.connect();

    const lock = await client.getMailboxLock('INBOX');

    try {
      const since = new Date(Date.now() - lookbackMinutes * 60 * 1000);

      // Search for emails from Netflix sender since the lookback time
      const searchCriteria: Record<string, unknown> = {
        from: netflixSender,
        since,
      };

      const messages = client.fetch(searchCriteria, {
        source: true,
        envelope: true,
      });

      const candidates: GmailSearchResult[] = [];

      for await (const msg of messages) {
        try {
          if (!msg.source) continue;
          const parsed = await simpleParser(msg.source as Buffer);
          const subject = (parsed as { subject?: string }).subject || '';
          const bodyText = (parsed as { text?: string }).text || '';
          const bodyHtml = (parsed as { html?: string | false }).html || '';

          // Strip HTML tags for text extraction
          const htmlText = typeof bodyHtml === 'string'
            ? bodyHtml.replace(/<[^>]+>/g, ' ')
            : '';
          const combined = `${subject} ${bodyText} ${htmlText}`;

          const code = extractOtp(combined);
          candidates.push({ code, subject });
        } catch {
          // Skip unparseable emails
        }
      }

      // Return the last found OTP (most recent message processed last)
      const found = candidates.reverse().find((c) => c.code !== null);
      if (found && found.code) {
        return { code: found.code, masked: maskOtp(found.code) };
      }

      return null;
    } finally {
      lock.release();
    }
  } finally {
    await client.logout();
  }
}

export { maskOtp };
