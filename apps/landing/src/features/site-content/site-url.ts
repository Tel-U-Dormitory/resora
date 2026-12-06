export function publicSiteUrl(value: string | undefined, environment?: string) {
  if (!value && environment === "production") throw new Error("SITE_URL is required at runtime");
  let url: URL;
  try { url = new URL(value ?? "http://127.0.0.1:3002"); }
  catch { throw new Error("SITE_URL must be a public HTTP(S) origin"); }
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.pathname !== "/" || url.search || url.hash || (environment === "production" && url.protocol !== "https:" && !loopback)) {
    throw new Error("SITE_URL must be an HTTPS origin (HTTP allowed for loopback tests)");
  }
  return url;
}
