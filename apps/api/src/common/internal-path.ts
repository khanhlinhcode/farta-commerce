// Every segment must start with a letter or digit, so "..", "//", "%", "\",
// query strings, fragments, spaces and control characters cannot appear.
const INTERNAL_PATH =
  /^\/(?:[a-z0-9][a-z0-9._-]*(?:\/[a-z0-9][a-z0-9._-]*)*)?\/?$/i;

/** True for a same-origin path that is safe to render as a link. */
export const isInternalPath = (value: string): boolean =>
  value.length <= 500 && INTERNAL_PATH.test(value);
