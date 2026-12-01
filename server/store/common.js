export const KEY_RE = /^bdos:[A-Za-z0-9:_.\-]{1,200}$/;
export const ATTACHMENT_PREFIX = 'bdos:file:';
export const isAttachment = (key) => key.startsWith(ATTACHMENT_PREFIX);

// Sign-in guard: after this many wrong passwords from one address, it waits out the window.
export const LOGIN_MAX_FAILURES = 5;
export const LOGIN_WINDOW_MS = 60_000;
