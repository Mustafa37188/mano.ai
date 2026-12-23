
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/chat" && request.method === "POST") {
      try {
        const { message } = await request.json();

        if (typeof message !== "string" || !message.trim()) {
          return Response.json({ error: "Message required" }, { status: 400 });
        }

        const result = await env.AI.run(
          "@cf/qwen/qwen3.8-27b",
          {
            messages: [
              {
                role: "system",
                content: "You are MANO AI, a friendly helpful assistant. Reply in the same language as the user: Roman Urdu, Urdu, or English."
              },
              {
                role: "user",
                content: message.slice(0, 4000)
              }
            ]
          }
        );

        const reply =
          result.response ||
          result.choices?.[0]?.message?.content;

        if (!reply) {
          console.error("Unexpected AI response:", result);
          throw new Error("Empty AI response");
        }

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
