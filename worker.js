
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/chat" && request.method === "POST") {
      try {
        const body = await request.json();
        const message = body.message;
        const history = Array.isArray(body.history) ? body.history : [];
        const fastMode = body.fastMode !== false;

        if (typeof message !== "string" || !message.trim()) {
          return Response.json({ error: "Message required" }, { status: 400 });
        }

        const safeHistory = history
          .filter(item =>
            ["user", "assistant"].includes(item.role) &&
            typeof item.content === "string"
          )
          .slice(-8)
          .map(item => ({
            role: item.role,
            content: item.content.slice(0, 1500)
          }));

        const result = await env.AI.run("@cf/qwen/qwen3.8-27b", {
          messages: [
            {
              role: "system",
              content: fastMode
                ? "You are MANO AI. Reply quickly, clearly and briefly. Match the user's language: Roman Urdu, Urdu or English. Be friendly and helpful."
                : "You are MANO AI, a friendly helpful assistant. Match the user's language: Roman Urdu, Urdu or English. Explain clearly."
            },
            ...safeHistory,
            { role: "user", content: message.slice(0, 4000) }
          ],
          max_tokens: fastMode ? 250 : 500,
          temperature: 0.5
        });

        const reply = result.response || result.choices?.[0]?.message?.content;

        if (!reply) throw new Error("Empty AI response");

        return Response.json({ reply });

      } catch (error) {
        console.error("MANO AI error:", error);
        return Response.json(
          { error: "MANO AI is temporarily unavailable." },
          { status: 500 }
        );
      }
    }

    return env.ASSETS.fetch(request);
  }
};
