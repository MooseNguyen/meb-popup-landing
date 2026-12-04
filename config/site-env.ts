// Validates the public URLs the page depends on. Both values end up in the
// HTML that anyone can read, so they are configuration, not secrets.

const FORM_HOSTS = new Set(['docs.google.com', 'forms.gle']);

export type SiteEnv = {
  registerFormUrl: string;
  siteUrl: string;
};

export function parseRegisterFormUrl(raw: string | undefined): string {
  if (!raw) throw new Error('VITE_REGISTER_FORM_URL is not set.');
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('VITE_REGISTER_FORM_URL is not a valid URL.');
  }
  const isGoogleForm =
    url.protocol === 'https:' &&
    FORM_HOSTS.has(url.hostname) &&
    (url.hostname === 'forms.gle' || url.pathname.startsWith('/forms/'));
  if (!isGoogleForm) {
    throw new Error('VITE_REGISTER_FORM_URL must be a https://docs.google.com/forms/… or https://forms.gle/… link.');
  }
  return url.href;
}

export function parseSiteUrl(raw: string | undefined): string {
  if (!raw) throw new Error('VITE_SITE_URL is not set (needed for absolute share-preview links).');
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('VITE_SITE_URL is not a valid URL.');
  }
  if (url.protocol !== 'https:' && url.hostname !== 'localhost') {
    throw new Error('VITE_SITE_URL must use https.');
  }
  return url.origin;
}

export function escapeHtmlAttribute(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}
