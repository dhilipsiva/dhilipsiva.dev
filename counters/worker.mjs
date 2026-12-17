const origin = "https://dhilipsiva.dev";
const events = new Set(["first", "active", "engaged", "demo", "explore", "youtube", "rss", "email"]);
const reply = status => new Response(null, {status, headers: {"Cache-Control": "no-store"}});

export default {
  async fetch(request, env) {
    if (request.url !== origin + "/_counts") return reply(404);
    if (request.method !== "POST") return reply(405);
    if (request.headers.get("origin") !== origin) return reply(403);
    if (request.headers.get("content-type") !== "application/json") return reply(415);
    const size = Number(request.headers.get("content-length"));
    if (!size || size > 64) return reply(413);
    const data = await request.json().catch(() => null);
    if (!data || Object.keys(data).length !== 2) return reply(400);
    const {event, age} = data;
    if (event === "return" ? !Number.isInteger(age) || age < 1 || age > 7
                           : !events.has(event) || age !== 0) return reply(400);

    // Returns are attributed to the first active UTC day. Never store the offset.
    const day = new Date(Date.now() - age * 86400000).toISOString().slice(0, 10);
    try {
      await env.DB.prepare(
        "INSERT INTO counts (day, event, total) VALUES (?, ?, 1) " +
        "ON CONFLICT(day, event) DO UPDATE SET total = total + 1"
      ).bind(day, event).run();
      return reply(204);
    } catch {
      return reply(503);
    }
  }
};
