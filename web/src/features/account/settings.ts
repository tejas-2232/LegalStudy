export function supabaseOrigin(value: string | undefined) {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && url.href === url.origin + "/")
      return url.origin;
  } catch {
    return undefined;
  }
}
