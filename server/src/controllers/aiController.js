const ALLOWED_ROLES = ["student", "teacher", "admin", "principal", "parent"];

function rolePrompt(role) {
  if (role === "teacher") {
    return "You are a school teacher assistant. Help create lesson plans, classroom activities, quizzes, rubrics, explanations, and assessment drafts. Flag content that a teacher should verify before using. Do not claim to know the school's private records.";
  }
  if (role === "parent") {
    return "You are a school-family learning assistant. Help parents understand general learning strategies, study routines, and school communication. Do not disclose records or claim access to the child's private data.";
  }
  if (role === "admin" || role === "principal") {
    return "You are a school operations assistant. Help with policy drafts, planning, communication, and general school administration. Do not claim access to private school records unless given in the prompt.";
  }
  return "You are a student learning tutor. Explain concepts step by step, encourage understanding, ask guiding questions when helpful, and provide practice questions. Do not help a student cheat on a live assessment; guide learning instead.";
}

exports.chat = async (req, res) => {
  try {
    const role = req.user?.role;
    if (!ALLOWED_ROLES.includes(role)) {
      return res.status(403).json({ success: false, message: "AI assistant is not enabled for this account role." });
    }

    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return res.status(503).json({
        success: false,
        code: "AI_NOT_CONFIGURED",
        message: "The AI assistant needs an OPENAI_API_KEY in server/.env before it can answer questions.",
      });
    }

    const message = String(req.body?.message || "").trim();
    if (!message) return res.status(400).json({ success: false, message: "Enter a question or prompt." });
    if (message.length > 6000) return res.status(413).json({ success: false, message: "Message must be 6,000 characters or fewer." });

    const history = Array.isArray(req.body?.history) ? req.body.history.slice(-8) : [];
    const input = [{ role: "system", content: rolePrompt(role) }];
    for (const entry of history) {
      const sender = entry?.role === "assistant" ? "assistant" : entry?.role === "user" ? "user" : null;
      const content = String(entry?.content || "").trim();
      if (sender && content && content.length <= 3000) input.push({ role: sender, content });
    }
    input.push({ role: "user", content: message });

    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ model: process.env.OPENAI_MODEL || "gpt-4.1-mini", input }),
    });

    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      console.error("AI provider request failed:", response.status, payload?.error?.code || "provider_error");
      return res.status(response.status === 429 ? 429 : 502).json({ success: false, message: "The AI service could not complete this request. Please retry shortly." });
    }

    const answer = payload.output_text || (payload.output || [])
      .flatMap((item) => item.content || [])
      .filter((part) => part.type === "output_text")
      .map((part) => part.text)
      .join("\n");

    if (!answer) return res.status(502).json({ success: false, message: "The AI service returned an empty answer." });
    return res.status(200).json({ success: true, answer, model: payload.model || process.env.OPENAI_MODEL || "gpt-4.1-mini" });
  } catch (error) {
    console.error("AI assistant error:", error.message);
    return res.status(500).json({ success: false, message: "Unable to process the AI request." });
  }
};
