export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/chat" && request.method === "POST") {
      try {
        const { message } = await request.json();

        if (!message || typeof message !== "string") {
          return Response.json({ error: "Message required" }, { status: 400 });
        }

        const result = await env.AI.run(
          "@cf/meta/llama-3.1-8b-instruct",
          {
            messages: [
              {
                role: "system",
                content: "You are MANO AI, a friendly helpful assistant. Reply in the same language as the user: Roman Urdu, Urdu, or English."
              },
              { role: "user", content: message.slice(0, 4000) }
            ]
          }
        );

        return Response.json({ reply: result.response });
      } catch (error) {
        return Response.json(
          { error: "MANO AI is temporarily unavailable." },
          { status: 500 }
        );
      }
    }

    return env.ASSETS.fetch(request);
  }
};
