import "server-only";

// Firecrawl REST scrape. Verify the endpoint version against
// https://docs.firecrawl.dev if this returns 404.
export async function scrape(url: string): Promise<{ markdown: string; title: string | null }> {
  const key = process.env.FIRECRAWL_API_KEY;
  if (!key) throw new Error("FIRECRAWL_API_KEY is not set");
  const res = await fetch("https://api.firecrawl.dev/v1/scrape", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    // Full page, not just "main content": hidden injection text must be visible to the reviewer.
    body: JSON.stringify({ url, formats: ["markdown"], onlyMainContent: false }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) {
    throw new Error(`Firecrawl failed (${res.status}): ${json?.error ?? "unknown error"}`);
  }
  const markdown: string = json.data?.markdown ?? "";
  if (!markdown.trim()) throw new Error("Firecrawl returned an empty page");
  return { markdown, title: json.data?.metadata?.title ?? null };
}
