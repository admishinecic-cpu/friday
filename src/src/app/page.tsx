"use client";

import { FormEvent, useEffect, useRef, useState } from "react";

type Message = { role: "user" | "assistant"; content: string };
type SpeechRecognitionLike = {
  lang: string; continuous: boolean; interimResults: boolean; maxAlternatives: number;
  onstart: (() => void) | null; onerror: ((event: any) => void) | null;
  onresult: ((event: any) => void) | null; onend: (() => void) | null; start: () => void; stop: () => void;
};

const welcome: Message = {
  role: "assistant",
  content: "Hello, I'm FRIDAY. നമസ്കാരം! How can I help you today?"
};

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([welcome]);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [voiceOn, setVoiceOn] = useState(false);
  const [lang, setLang] = useState<"ml-IN" | "en-IN">("ml-IN");
  const [status, setStatus] = useState("Ready");
  const chatRef = useRef<HTMLDivElement>(null);
  const recognition = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("friday_chat_history");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.every((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")) setMessages(parsed.slice(-60));
      }
    } catch { /* Ignore unavailable or invalid local history. */ }
  }, []);

  useEffect(() => {
    try { localStorage.setItem("friday_chat_history", JSON.stringify(messages.slice(-60))); } catch { /* Storage may be disabled. */ }
    chatRef.current?.scrollTo({ top: chatRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  useEffect(() => () => {
    try { recognition.current?.stop(); } catch { /* Already stopped. */ }
    if (typeof window !== "undefined" && window.speechSynthesis) window.speechSynthesis.cancel();
  }, []);

  async function sendMessage(text: string) {
    const content = text.trim();
    if (!content || busy) return;
    const next: Message[] = [...messages, { role: "user", content }];
    setMessages(next);
    setValue("");
    setBusy(true);
    setStatus("FRIDAY is thinking…");
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.filter((m) => m.role !== "assistant" || m.content !== welcome.content).slice(-20) })
      });
      if (!response.ok) {
        let error = "FRIDAY couldn't answer. Please try again.";
        try { const data = await response.json(); if (data.error) error = data.error; } catch { /* Keep fallback. */ }
        setMessages((current) => [...current, { role: "assistant", content: error }]);
        setStatus("Please try again");
        return;
      }
      const answer = (await response.text()).trim() || "I couldn't generate a response. Please try again.";
      setMessages((current) => [...current, { role: "assistant", content: answer }]);
      setStatus("Ready");
      if (voiceOn && typeof window !== "undefined" && window.speechSynthesis) {
        const utterance = new SpeechSynthesisUtterance(answer);
        utterance.lang = lang;
        const voices = window.speechSynthesis.getVoices();
        const preferred = voices.find((v) => v.lang.toLowerCase().startsWith(lang === "ml-IN" ? "ml" : "en-in") && /female|woman/i.test(v.name));
        if (preferred) utterance.voice = preferred;
        window.speechSynthesis.speak(utterance);
      }
    } catch {
      setMessages((current) => [...current, { role: "assistant", content: "Network error. Check your connection and try again." }]);
      setStatus("Connection error");
    } finally { setBusy(false); }
  }

  function startListening() {
    const w = window as any;
    const SpeechRecognitionCtor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRecognitionCtor) { setStatus("Voice input isn't supported here. Try Chrome on Android."); return; }
    try {
      const rec: SpeechRecognitionLike = new SpeechRecognitionCtor();
      rec.lang = lang; rec.continuous = false; rec.interimResults = false; rec.maxAlternatives = 1;
      rec.onstart = () => { setVoiceOn(true); setStatus("Listening… speak naturally"); };
      rec.onerror = (event) => { setStatus(event.error === "not-allowed" ? "Allow microphone access in browser settings." : "I couldn't hear that. Try again."); setVoiceOn(false); };
      rec.onresult = (event) => {
        const heard = event.results?.[0]?.[0]?.transcript?.trim();
        if (heard) { setValue(heard); setStatus("Voice captured. Tap Send."); }
      };
      rec.onend = () => setVoiceOn(false);
      recognition.current = rec;
      rec.start();
    } catch { setVoiceOn(false); setStatus("Couldn't start the microphone. Please try again."); }
  }

  function stopSpeaking() {
    if (typeof window !== "undefined" && window.speechSynthesis) window.speechSynthesis.cancel();
    try { recognition.current?.stop(); } catch { /* Already stopped. */ }
    setVoiceOn(false); setStatus("Ready");
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage(value);
  }

  return (
    <main className="shell">
      <section className="panel">
        <header style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap"}}>
          <div>
            <div className="title">FRIDAY</div>
            <div className="muted">Your private personal secretary · നിങ്ങളുടെ വ്യക്തിഗത സഹായി</div>
          </div>
          <span className="tag">● PRIVATE ASSISTANT</span>
        </header>

        <div className="nav">
          <button className="btn" type="button" onClick={() => setLang("ml-IN")} aria-pressed={lang === "ml-IN"}>മലയാളം</button>
          <button className="btn" type="button" onClick={() => setLang("en-IN")} aria-pressed={lang === "en-IN"}>English</button>
          <button className="btn" type="button" onClick={stopSpeaking}>Stop voice</button>
          <button className="btn" type="button" onClick={() => { setMessages([welcome]); localStorage.removeItem("friday_chat_history"); }}>New chat</button>
        </div>

        <div className="chat" ref={chatRef} aria-live="polite">
          {messages.map((message, index) => (
            <div className={`bubble ${message.role}`} key={index}>
              <b>{message.role === "assistant" ? "FRIDAY" : "YOU"}</b>
              {message.content}
            </div>
          ))}
          {busy && <div className="bubble assistant"><b>FRIDAY</b>Thinking…</div>}
        </div>

        <div className="status" role="status">{status}</div>
        <form className="composer" onSubmit={submit}>
          <input value={value} onChange={(event) => setValue(event.target.value)} placeholder={lang === "ml-IN" ? "എന്താണ് സഹായം വേണ്ടത്?" : "Message FRIDAY…"} aria-label="Message FRIDAY" />
          <button className="btn" type="button" onClick={startListening} disabled={busy || voiceOn} aria-label="Start voice input">🎙</button>
          <button className="btn" type="submit" disabled={busy || !value.trim()}>Send</button>
        </form>
        <p className="muted">Voice availability depends on your browser and device. Chat history is stored on this device only.</p>
      </section>
    </main>
  );
}
