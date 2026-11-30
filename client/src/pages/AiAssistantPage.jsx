import { useState } from "react";
import axios from "axios";
import { Bot, Send, Sparkles, UserRound, Trash2, AlertCircle } from "lucide-react";
import "./AiAssistantPage.css";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";

export default function AiAssistantPage({ token, role = "student" }) {
  const isTeacher = role === "teacher";
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content: isTeacher
        ? "I can help you draft lesson plans, quizzes, rubrics, classroom activities, and explanations. Review AI-generated material before using it with students."
        : "What are you learning today? I can explain a topic, help you practise, or create revision questions. I'll focus on helping you understand."
    }
  ]);
  const [prompt, setPrompt] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  async function sendMessage(event) {
    event.preventDefault();
    const message = prompt.trim();
    if (!message || sending) return;
    const history = messages.slice(-8).map(({ role: messageRole, content }) => ({ role: messageRole, content }));
    setMessages((previous) => [...previous, { role: "user", content: message }]);
    setPrompt("");
    setSending(true);
    setError("");
    try {
      const response = await axios.post(`${API_BASE}/ai/chat`, { message, history }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setMessages((previous) => [...previous, { role: "assistant", content: response.data?.answer || "I couldn't generate an answer this time." }]);
    } catch (requestError) {
      const errorMessage = requestError.response?.data?.message || "Unable to reach the AI assistant. Please try again.";
      setError(errorMessage);
      setMessages((previous) => [...previous, { role: "assistant", content: `I couldn't answer that request: ${errorMessage}` }]);
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="ai-assistant-page">
      <header className="ai-assistant-header">
        <div className="ai-assistant-heading-icon"><Sparkles size={23} /></div>
        <div>
          <p className="ai-assistant-eyebrow">{isTeacher ? "TEACHING WORKSPACE" : "PERSONAL LEARNING SPACE"}</p>
          <h1>{isTeacher ? "AI Teaching Assistant" : "AI Learning Assistant"}</h1>
          <p>{isTeacher ? "Prepare learning resources faster, then review them before use." : "Ask questions, practise topics, and build your understanding step by step."}</p>
        </div>
        <button className="ai-clear-button" type="button" onClick={() => { setMessages([]); setError(""); }} title="Clear conversation"><Trash2 size={16} /> Clear</button>
      </header>

      <div className="ai-assistant-disclaimer"><AlertCircle size={16} /><span>AI answers can contain mistakes. Verify important school, assessment, and safety information.</span></div>

      <div className="ai-chat-window" aria-live="polite">
        {messages.length === 0 ? (
          <div className="ai-chat-empty"><Bot size={30} /><strong>Start a new conversation</strong><p>Ask a question or choose a prompt below.</p></div>
        ) : messages.map((item, index) => (
          <article className={`ai-message ai-message-${item.role}`} key={`${index}-${item.role}`}>
            <div className="ai-message-avatar">{item.role === "assistant" ? <Bot size={17} /> : <UserRound size={17} />}</div>
            <div className="ai-message-content"><span>{item.role === "assistant" ? (isTeacher ? "Teaching assistant" : "Learning tutor") : "You"}</span><p>{item.content}</p></div>
          </article>
        ))}
        {sending && <div className="ai-typing"><span /><span /><span /> Thinking…</div>}
      </div>

      {error && <div className="ai-error" role="alert">{error}</div>}

      {messages.length < 3 && (
        <div className="ai-suggestions">
          {(isTeacher ? ["Draft a lesson plan", "Create a 10-question quiz", "Build a grading rubric"] : ["Explain a difficult topic", "Create revision questions", "Help me plan a study session"]).map((suggestion) => (
            <button key={suggestion} type="button" onClick={() => setPrompt(suggestion)}>{suggestion}</button>
          ))}
        </div>
      )}

      <form className="ai-composer" onSubmit={sendMessage}>
        <textarea aria-label="Your question" placeholder={isTeacher ? "Ask for a lesson plan, quiz, rubric, or teaching idea…" : "Ask a question about what you're learning…"} value={prompt} maxLength={6000} rows={2} onChange={(event) => setPrompt(event.target.value)} required />
        <button type="submit" disabled={sending || !prompt.trim()}><Send size={17} /> {sending ? "Sending…" : "Send"}</button>
      </form>
      <p className="ai-character-note">{prompt.length}/6000 characters</p>
    </section>
  );
}
