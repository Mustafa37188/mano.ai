
if (request.method === "POST" && url.pathname === "/api/generate") {
  try {
    const { prompt } = await request.json();

    if (typeof prompt !== "string" || !prompt.trim()) {
      return Response.json({ error: "Please enter a description." }, { status: 400 });
    }

    const result = await env.AI.run(
      "@cf/black-forest-labs/flux-1-schnell",
      { prompt: prompt.trim().slice(0, 2048), steps: 4 }
    );

    if (!result?.image) throw new Error("No image returned");

    return Response.json({
      dataURI: `data:image/jpeg;base64,${result.image}`
    });
  } catch (error) {
    console.error("Image generation:", error);
    return Response.json({ error: "Image generation failed. Check Workers AI." }, { status: 500 });
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "POST" && url.pathname === "/api/chat") {
      try {
        const body = await request.json();
        const message = typeof body.message === "string" ? body.message.slice(0, 4000) : "";
        const imageData = typeof body.imageData === "string" ? body.imageData : "";
        const history = Array.isArray(body.history) ? body.history : [];
        const fastMode = body.fastMode !== false;

        if (!message.trim() && !imageData) {
          return Response.json({ error: "Message required" }, { status: 400 });
        }

        const safeHistory = history
          .filter(x => ["user", "assistant"].includes(x.role) && typeof x.content === "string")
          .slice(-8)
          .map(x => ({ role: x.role, content: x.content.slice(0, 1500) }));

        let result;

        if (imageData) {
          if (!imageData.startsWith("data:image/") || imageData.length > 7_000_000) {
            return Response.json({ error: "Invalid or oversized image." }, { status: 400 });
          }

          result = await env.AI.run("@cf/meta/llama-3.2-11b-vision-instruct", {
            messages: [
              {
                role: "system",
                content: "You are MANO AI. Understand the user's image and answer clearly. Match the user's language: Roman Urdu, Urdu or English. Never claim to edit an image unless you actually generated an edited image."
              },
              ...safeHistory,
              { role: "user", content: message || "Describe this image." }
            ],
            image: imageData
          });
        } else {
          result = await env.AI.run("@cf/qwen/qwen3.8-27b", {
            messages: [
              {
                role: "system",
                content: fastMode
                  ? "You are MANO AI. Reply quickly, clearly and briefly. Match the user's language: Roman Urdu, Urdu or English."
                  : "You are MANO AI, a helpful assistant. Explain clearly and accurately. Match the user's language: Roman Urdu, Urdu or English."
              },
              ...safeHistory,
              { role: "user", content: message }
            ],
            max_tokens: fastMode ? 300 : 700,
            temperature: 0.5
          });
        }

        const reply = result.response || result.choices?.[0]?.message?.content;
        if (!reply) throw new Error("Empty AI response");

        return Response.json({ reply });
      } catch (error) {
        console.error("MANO chat error:", error);
        return Response.json({ error: "MANO AI is temporarily unavailable. Please try again." }, { status: 500 });
      }
    }

    if (request.method === "POST" && url.pathname === "/api/generate") {
      try {
        const body = await request.json();
        const prompt = typeof body.prompt === "string" ? body.prompt.trim().slice(0, 1500) : "";

        if (!prompt) {
          return Response.json({ error: "Please enter an image description." }, { status: 400 });
        }

        const image = await env.AI.run("@cf/black-forest-labs/flux-1-schnell", {
          prompt,
          width: 1024,
          height: 1024,
          num_steps: 4
        });

        return new Response(image, {
          headers: {
            "Content-Type": "image/png",
            "Cache-Control": "no-store"
          }
        });
      } catch (error) {
        console.error("MANO image error:", error);
        return Response.json({ error: "Image generation is unavailable right now." }, { status: 500 });
      }
    }

    return env.ASSETS.fetch(request);
  }
};
