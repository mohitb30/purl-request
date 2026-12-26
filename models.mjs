// The model is reached through a connector as well, so its key never comes near this program either.
/** An OpenAI-style chat endpoint, for example Gemini's or OpenRouter's, behind the Sprites gateway. */
export function chat(base, model, fetcher = fetch) {
  return async (messages, tools, wait) => {
    for (let t = 0; ; t++) {
      const r = await fetcher(`${base.replace(/\/$/, "")}/chat/completions`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ model, messages, tools, tool_choice: "auto", temperature: 1 }), signal: AbortSignal.timeout(45000) });
      if (r.ok) { const m = (await r.json()).choices?.[0]?.message; if (!m) throw new Error("The model said nothing."); return { ...m, role: "assistant", content: m.content || "" }; }
      if (t >= 3 || ![429, 500, 502, 503].includes(r.status)) throw new Error(`The model answered ${r.status}: ${(await r.text().catch(() => "")).slice(0, 300)}`);
      wait?.(r.status); await new Promise((ok) => setTimeout(ok, [5000, 15000, 30000][t]));
    }
  };
}
