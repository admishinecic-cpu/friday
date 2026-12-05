import { NextRequest, NextResponse } from "next/server";
import { valid } from "../../../lib/auth";

export const runtime = "nodejs";

const SYSTEM_PROMPT = `You are FRIDAY, a calm, intelligent, professional personal secretary and executive assistant. You are not a romantic companion. Reply naturally in Malayalam, English, or a natural mix matching the user. Keep responses clear, useful and concise. Help with personal planning and relevant Admishine consultancy context. Treat old financial figures as historical, not current. Keep personal and business finances separate. Proactively identify priorities, deadlines and risks only when supported by information the user has provided. Ask explicit approval before payments, transfers, investments, sending payment instructions, or changing financial records. Never ask for PINs, passwords, API keys, or card details.`;

export async function POST(request: NextRequest) {
  if (!await valid(request.cookies.get("friday_session")?.value)) {
    return NextResponse.json({ error: "Unlock FRIDAY again" }, { status: 401 });
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "OPENAI_API_KEY is missing for this deployment." }, { status: 503 });
  }

  try {
    const body = await request.json();
    const messages = Array.isArray(body.messages) ? body.messages : [];
    const safeMessages = messages.slice(-20).filter((m: any) =>
      m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string"
    );

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "gpt-4.1-mini",
        messages: [{ role: "system", content: SYSTEM_PROMPT }, ...safeMessages],
        temperature: 0.4
      })
    });

    const data = await response.json();
    if (!response.ok) {
      console.error("OpenAI API error", response.status, data?.error?.type || "unknown");
      const status = response.status === 429 ? 429 : response.status === 401 ? 502 : 502;
      const message = response.status === 429
        ? "OpenAI usage limit reached. Check API billing and limits."
        : response.status === 401
          ? "OpenAI rejected the API key. Check the Preview environment variable."
          : "OpenAI request failed. Please try again.";
      return NextResponse.json({ error: message }, { status });
    }

    const answer = data.choices?.[0]?.message?.content;
    return new Response(typeof answer === "string" && answer.trim() ? answer : "I couldn't generate a response. Please try again.", {
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }
    });
  } catch (error) {
    console.error("FRIDAY chat request failed", error);
    return NextResponse.json({ error: "FRIDAY could not reach OpenAI. Please try again." }, { status: 502 });
  }
}