import "server-only";

// Scrape readable evidence and retain the HTML for the injection pre-scan.
export async function scrape(url: string): Promise<{ markdown: string; rawHtml: string }> {
  const key = process.env.FIRECRAWL_API_KEY;
  if (!key) throw new Error("FIRECRAWL_API_KEY is not set");
  const res = await fetch("https://api.firecrawl.dev/v2/scrape", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ url, formats: ["markdown", "rawHtml"], onlyMainContent: false, maxAge: 0 }), // always review the live page, never a cached copy
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) {
    throw new Error(`Firecrawl failed (${res.status}): ${json?.error ?? "unknown error"}`);
  }
  const markdown: string = json.data?.markdown ?? "";
  if (!markdown.trim()) throw new Error("Firecrawl returned an empty page");
  return { markdown, rawHtml: json.data?.rawHtml ?? "" };
}
