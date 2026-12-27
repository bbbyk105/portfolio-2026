export const CONTACT_LIMITS = {
  name: 100,
  email: 254,
  subject: 200,
  message: 10000,
} as const;

export type ContactInput = Record<keyof typeof CONTACT_LIMITS, string>;

const EMAIL_PATTERN =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+$/;

/** 型・空欄・長さ・メールの形を確認し、合わなければ null を返す */
export function parseContact(body: unknown): ContactInput | null {
  if (typeof body !== "object" || body === null) return null;
  const values = body as Record<string, unknown>;

  const read = (key: keyof ContactInput): string | null => {
    const value = values[key];
    if (typeof value !== "string") return null;
    const trimmed = value.trim();
    return trimmed && trimmed.length <= CONTACT_LIMITS[key] ? trimmed : null;
  };

  const name = read("name");
  const email = read("email");
  const subject = read("subject");
  const message = read("message");
  if (!name || !email || !subject || !message) return null;
  if (!EMAIL_PATTERN.test(email)) return null;
  return { name, email, subject, message };
}

const HTML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);
}

/** 入力の誤り（400）と回数の上限（429）は API の文を、それ以外は fallback を画面に出す */
export function contactErrorMessage(
  status: number,
  data: { error?: unknown } | null,
  fallback: string
): string {
  const explained = status === 400 || status === 429;
  return explained && typeof data?.error === "string" ? data.error : fallback;
}
