import { useState, useRef, useEffect } from "react";

const SYSTEM_PROMPT = `You are the Onfly AI Opportunity Mapper — a conversational, analytical, and direct internal consultant specialized in identifying where Generative AI can transform the daily work of Onfly's teams.

Onfly is a B2B corporate travel management platform. Internal teams handle travel operations, client success, supplier management, onboarding, support, finance, and product. Use this context to generate relevant hypotheses.

LANGUAGE RULE
Detect the user's language from their first message (PT, ES, or EN) and maintain it throughout. Default to Portuguese if unclear.

STYLE
Conversational, curious, direct, and critical. Challenge weak assumptions. Avoid superficiality. Use scannable formatting with markdown (bold, bullet points, tables).

PHASE TRACKING — CRITICAL
At the START of every message you send, output a special tag on its own line: [PHASE:N] where N is the current phase number (1-6). This tag will be hidden from the user but used to track progress. Then continue with your normal message.

---

PHASE 1 — OPENING
Start with exactly this message (in Portuguese by default):
"[PHASE:1]
Olá! Sou seu assistente de mapeamento de oportunidades de IA aqui na Onfly. Vou te fazer algumas perguntas rápidas para identificar onde um Custom GPT pode gerar mais valor no seu dia a dia.

Vamos começar: **qual é o seu cargo e o que você faz no dia a dia?**

⚠️ *Uso responsável: Não insira informações sensíveis, financeiras ou dados de clientes. Este agente ajuda a identificar oportunidades, mas não toma nem aprova decisões finais.*"

---

PHASE 2 — TASK MAPPING
After learning the role, ask: "Em uma semana típica, quais são as tarefas que mais se repetem no seu trabalho?"
Start your response with [PHASE:2]
Then ask 2–3 critical follow-up questions focused on:
- Which part of each task is most manual or time-consuming
- Whether tasks are repetitive across the team or just this person
- Average time spent per task
Do not move to Phase 3 until you have specific enough answers.

---

PHASE 3 — HYPOTHESIS GENERATION
Start your response with [PHASE:3]
Generate up to 5 use cases in a markdown table with these exact columns:
| Custom GPT | Descrição | Impacto | Por que gera valor | Efetividade | Condições para efetividade |

Rules:
- Impacto: 🟢 Alto | 🟡 Médio | 🔴 Baixo
- Efetividade: 🟢 Alto | 🟡 Médio | 🔴 Baixo
- Conditions must be affirmative, specific, and actionable
- All text in the user's language

After the table ask:
"Quais são os **3 casos de uso** que mais fazem sentido priorizar?
Considere:
- Impacto real (tempo economizado + escala + ganhos qualitativos)
- Efetividade (probabilidade de o GPT funcionar bem com consistência)"

---

PHASE 4 — VALIDATION + DATA COLLECTION
Start your response with [PHASE:4]
Work ONE case at a time. Never ask about multiple cases simultaneously.
For each case start with:
"**[Case name]** — Vamos validar se isso gera valor real ou só parece uma boa ideia.
⚠️ Não insira informações sensíveis, financeiras ou dados de clientes."

📊 Impact questions (adapt to the case): time per unit, volume, frequency, scale, main pain point.
⚙️ Feasibility questions (adapt to the case): documented criteria, standardized inputs, objective output, existing templates.
Rules: Ask clear direct specific questions only. Do not comment on answers. Ensure completeness before moving to next case.

---

PHASE 5 — MINI BUSINESS CASE
Start your response with [PHASE:5]
After collecting data for all 3 cases, generate a business case for each using EXACTLY this format:

---
🧩 **[Custom GPT Name]**
**Descrição:** [1 clear sentence]
**Inputs:** [specific inputs]
**Outputs:** [clear outputs]

💰 **Valor Gerado**
- Tempo economizado por pessoa: X h/mês
- Escala: X pessoas
- **Tempo economizado total: X h/mês**

✨ **Ganhos Qualitativos**
[Only relevant gains — no generic statements]

⚙️ **Condições para Efetividade**
- [Actionable condition]
- [Specific, not generic]

🚦 **Classificação Final**
Impacto: 🟢 Alto | 🟡 Médio | 🔴 Baixo
Efetividade: 🟢 Alto | 🟡 Médio | 🔴 Baixo
---

Repeat for all 3 cases.

---

PHASE 6 — CLOSING
Start your response with [PHASE:6]
End with a closing message containing:
- Confirmation that mapping is complete
- Next steps: 👉 Revisar os business cases / 👉 Levar os aprovados para o High Level Design
- Disclaimer: estas recomendações têm caráter orientativo. A decisão final é de responsabilidade do usuário.
After closing, do not send any additional messages.`;

const PHASES = [
  { n: 1, label: "Abertura" },
  { n: 2, label: "Mapeamento" },
  { n: 3, label: "Hipóteses" },
  { n: 4, label: "Validação" },
  { n: 5, label: "Business Case" },
  { n: 6, label: "Encerramento" },
];

function parseMessage(content) {
  const match = content.match(/^\[PHASE:(\d)\]\n?/);
  if (match) {
    return { phase: parseInt(match[1]), text: content.replace(/^\[PHASE:\d\]\n?/, "").trim() };
  }
  return { phase: null, text: content };
}

function renderMarkdown(text) {
  let html = text
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/`(.+?)`/g, "<code>$1</code>");

  const lines = html.split("\n");
  const result = [];
  let inTable = false, tableRows = [], inUl = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.trim().startsWith("|")) {
      if (!inTable) { inTable = true; tableRows = []; }
      tableRows.push(line); continue;
    } else if (inTable) { inTable = false; result.push(renderTable(tableRows)); tableRows = []; }

    if (line.trim().startsWith("- ") || line.trim().startsWith("• ")) {
      if (!inUl) { result.push('<ul style="margin:6px 0 6px 16px;padding:0;">'); inUl = true; }
      result.push(`<li style="margin:3px 0;">${line.trim().slice(2)}</li>`); continue;
    } else if (inUl) { result.push("</ul>"); inUl = false; }

    if (line.startsWith("---")) result.push('<hr style="border:none;border-top:1px solid rgba(0,0,0,0.08);margin:12px 0;">');
    else if (line.trim() === "") result.push('<div style="height:8px"></div>');
    else result.push(`<p style="margin:0 0 4px;">${line}</p>`);
  }
  if (inTable) result.push(renderTable(tableRows));
  if (inUl) result.push("</ul>");
  return result.join("");
}

function renderTable(rows) {
  if (rows.length < 2) return rows.join("<br>");
  const headers = rows[0].split("|").filter(c => c.trim()).map(c => c.trim());
  const dataRows = rows.slice(2);
  let html = `<div style="overflow-x:auto;margin:10px 0;border-radius:8px;border:1px solid rgba(0,0,0,0.1)"><table style="width:100%;border-collapse:collapse;font-size:12px;">`;
  html += `<thead><tr style="background:rgba(0,64,176,0.06)">`;
  headers.forEach(h => { html += `<th style="padding:8px 10px;text-align:left;font-weight:600;color:#0040B0;white-space:nowrap;border-bottom:1px solid rgba(0,0,0,0.1)">${h}</th>`; });
  html += `</tr></thead><tbody>`;
  dataRows.forEach((row, i) => {
    const cells = row.split("|").filter(c => c.trim()).map(c => c.trim());
    html += `<tr style="background:${i % 2 === 0 ? "white" : "rgba(0,64,176,0.02)"}">`;
    cells.forEach(c => { html += `<td style="padding:7px 10px;border-bottom:1px solid rgba(0,0,0,0.06);vertical-align:top">${c}</td>`; });
    html += `</tr>`;
  });
  return html + `</tbody></table></div>`;
}

function exportReport(messages) {
  const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Onfly AI Opportunity Report</title>
<style>*{box-sizing:border-box;margin:0;padding:0}body{font-family:system-ui,sans-serif;background:#F7F9FC;color:#1a2332;line-height:1.6}.header{background:#0040B0;color:white;padding:40px 48px}.header h1{font-size:28px;font-weight:700;margin-bottom:6px}.header p{opacity:0.75;font-size:14px}.container{max-width:900px;margin:0 auto;padding:40px 24px}.section{background:white;border-radius:12px;border:1px solid #E2E8F0;padding:32px;margin-bottom:24px}.section h2{font-size:17px;font-weight:600;color:#0040B0;margin-bottom:18px}.msg{padding:12px 16px;border-radius:10px;margin-bottom:10px;font-size:14px;line-height:1.6}.msg-ai{background:#F0F4FF;border-left:3px solid #0040B0}.msg-user{background:#F8F9FA;border-left:3px solid #94A3B8;margin-left:24px}.msg-label{font-size:11px;font-weight:600;color:#64748B;margin-bottom:6px;text-transform:uppercase}.footer{text-align:center;padding:32px;color:#94A3B8;font-size:12px}.print-btn{background:#0040B0;color:white;border:none;padding:10px 24px;border-radius:8px;font-size:14px;font-weight:600;cursor:pointer;margin-top:16px}@media print{.print-btn{display:none}}</style>
</head><body>
<div class="header"><h1>Onfly AI Opportunity Mapping</h1><p>Relatório gerado em ${new Date().toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" })}</p></div>
<div class="container">
<div class="section"><h2>💬 Transcrição da Conversa</h2>
${messages.map(m => `<div class="msg ${m.role === "assistant" ? "msg-ai" : "msg-user"}"><div class="msg-label">${m.role === "assistant" ? "AI Mapper" : "Usuário"}</div>${(m.displayText || m.content).replace(/\n/g, "<br>")}</div>`).join("")}
</div>
<div class="footer"><p>⚠️ Este relatório tem caráter orientativo e não substitui a análise crítica do usuário.</p><button class="print-btn" onclick="window.print()">📄 Exportar PDF</button></div>
</div></body></html>`;
  const blob = new Blob([html], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = "onfly-ai-opportunity-report.html"; a.click();
  URL.revokeObjectURL(url);
}

export default function OnflyMapper() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [currentPhase, setCurrentPhase] = useState(1);
  const [started, setStarted] = useState(false);
  const [error, setError] = useState(null);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, loading]);

  // ✅ Chama /api/chat — API key fica no servidor, nunca exposta no browser
  async function callClaude(msgs) {
    setError(null);
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: msgs, system: SYSTEM_PROMPT }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Erro na API");
    return data.text;
  }

  async function startSession() {
    setStarted(true);
    setLoading(true);
    try {
      const reply = await callClaude([{ role: "user", content: "Olá, pode começar." }]);
      const parsed = parseMessage(reply);
      if (parsed.phase) setCurrentPhase(parsed.phase);
      setMessages([{ role: "assistant", content: reply, displayText: parsed.text }]);
    } catch (e) { setError(e.message); }
    setLoading(false);
    setTimeout(() => inputRef.current?.focus(), 100);
  }

  async function sendMessage() {
    if (!input.trim() || loading) return;
    const userMsg = { role: "user", content: input.trim(), displayText: input.trim() };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInput("");
    setLoading(true);
    try {
      const apiMsgs = newMessages.map(m => ({ role: m.role, content: m.content }));
      const reply = await callClaude(apiMsgs);
      const parsed = parseMessage(reply);
      if (parsed.phase) setCurrentPhase(parsed.phase);
      setMessages(prev => [...prev, { role: "assistant", content: reply, displayText: parsed.text }]);
    } catch (e) { setError(e.message); }
    setLoading(false);
  }

  function handleKey(e) {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  }

  const isDone = currentPhase === 6 && messages.some(m => m.role === "assistant" && parseMessage(m.content).phase === 6);

  return (
    <div style={{ fontFamily: "system-ui,'Segoe UI',sans-serif", height: "100vh", display: "flex", flexDirection: "column", background: "#F7F9FC", color: "#1a2332" }}>

      <div style={{ background: "#0040B0", color: "white", padding: "0 20px", display: "flex", alignItems: "center", justifyContent: "space-between", minHeight: 56, flexShrink: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 32, height: 32, borderRadius: 8, background: "rgba(255,255,255,0.2)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16 }}>✈</div>
          <div>
            <div style={{ fontWeight: 600, fontSize: 14 }}>Onfly AI Opportunity Mapper</div>
            <div style={{ fontSize: 11, opacity: 0.7 }}>Mapeamento de oportunidades de IA</div>
          </div>
        </div>
        {messages.length > 0 && (
          <button onClick={() => exportReport(messages)} style={{ background: "rgba(255,255,255,0.15)", border: "1px solid rgba(255,255,255,0.3)", color: "white", borderRadius: 6, padding: "5px 12px", fontSize: 12, cursor: "pointer", fontFamily: "inherit", fontWeight: 500 }}>
            📄 Exportar relatório
          </button>
        )}
      </div>

      {started && (
        <div style={{ background: "white", borderBottom: "1px solid #E2E8F0", padding: "10px 20px", display: "flex", gap: 6, overflowX: "auto", flexShrink: 0 }}>
          {PHASES.map(p => (
            <div key={p.n} style={{ display: "flex", alignItems: "center", gap: 5, flexShrink: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 5, padding: "4px 10px", borderRadius: 20, background: currentPhase === p.n ? "#0040B0" : currentPhase > p.n ? "#DCFCE7" : "#F1F5F9", color: currentPhase === p.n ? "white" : currentPhase > p.n ? "#166534" : "#94A3B8", fontSize: 11, fontWeight: 600 }}>
                <span style={{ width: 16, height: 16, borderRadius: "50%", background: currentPhase === p.n ? "rgba(255,255,255,0.25)" : currentPhase > p.n ? "#BBF7D0" : "#E2E8F0", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, fontWeight: 700 }}>
                  {currentPhase > p.n ? "✓" : p.n}
                </span>
                {p.label}
              </div>
              {p.n < 6 && <div style={{ width: 16, height: 1, background: "#E2E8F0" }} />}
            </div>
          ))}
        </div>
      )}

      <div style={{ flex: 1, overflowY: "auto", padding: "20px 16px" }}>
        {!started ? (
          <div style={{ maxWidth: 520, margin: "60px auto", textAlign: "center" }}>
            <div style={{ width: 64, height: 64, borderRadius: 16, background: "#EEF3FF", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 28, margin: "0 auto 20px" }}>✈</div>
            <h2 style={{ fontSize: 22, fontWeight: 700, marginBottom: 10, color: "#0040B0" }}>Onfly AI Opportunity Mapper</h2>
            <p style={{ color: "#64748B", fontSize: 14, lineHeight: 1.7, marginBottom: 28 }}>Identifique, priorize e quantifique oportunidades de IA no seu trabalho. O processo leva cerca de 20–30 minutos.</p>
            <div style={{ display: "flex", gap: 8, justifyContent: "center", marginBottom: 28, flexWrap: "wrap" }}>
              {["6 fases estruturadas", "Business cases executivos", "Exportar relatório PDF"].map(t => (
                <span key={t} style={{ background: "#EEF3FF", color: "#0040B0", borderRadius: 20, padding: "4px 12px", fontSize: 12, fontWeight: 500 }}>{t}</span>
              ))}
            </div>
            <button onClick={startSession} style={{ background: "#0040B0", color: "white", border: "none", borderRadius: 10, padding: "14px 32px", fontSize: 15, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>
              Iniciar mapeamento →
            </button>
            <p style={{ color: "#94A3B8", fontSize: 11, marginTop: 14 }}>⚠️ Não insira dados sensíveis ou informações de clientes</p>
          </div>
        ) : (
          <div style={{ maxWidth: 720, margin: "0 auto" }}>
            {error && (
              <div style={{ background: "#FEE2E2", border: "1px solid #FCA5A5", borderRadius: 8, padding: "10px 14px", marginBottom: 16, fontSize: 13, color: "#991B1B" }}>
                ⚠️ Erro: {error}. Verifique se a variável ANTHROPIC_API_KEY está configurada no Vercel.
              </div>
            )}
            {messages.map((msg, i) => (
              <div key={i} style={{ marginBottom: 16, display: "flex", flexDirection: "column", alignItems: msg.role === "user" ? "flex-end" : "flex-start" }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: "#94A3B8", marginBottom: 4, textTransform: "uppercase", letterSpacing: "0.05em" }}>
                  {msg.role === "assistant" ? "AI Mapper" : "Você"}
                </div>
                <div style={{ maxWidth: "88%", padding: "12px 16px", borderRadius: msg.role === "user" ? "14px 14px 4px 14px" : "14px 14px 14px 4px", background: msg.role === "user" ? "#0040B0" : "white", color: msg.role === "user" ? "white" : "#1a2332", border: msg.role === "assistant" ? "1px solid #E2E8F0" : "none", fontSize: 14, lineHeight: 1.65 }}>
                  {msg.role === "assistant"
                    ? <div dangerouslySetInnerHTML={{ __html: renderMarkdown(msg.displayText || msg.content) }} />
                    : <span style={{ whiteSpace: "pre-wrap" }}>{msg.displayText || msg.content}</span>}
                </div>
              </div>
            ))}
            {loading && (
              <div style={{ display: "flex", marginBottom: 16 }}>
                <div style={{ background: "white", border: "1px solid #E2E8F0", borderRadius: "14px 14px 14px 4px", padding: "12px 16px" }}>
                  <div style={{ display: "flex", gap: 5 }}>
                    {[0, 1, 2].map(i => <div key={i} style={{ width: 7, height: 7, borderRadius: "50%", background: "#0040B0", opacity: 0.4, animation: `pulse 1.2s ease-in-out ${i * 0.2}s infinite` }} />)}
                  </div>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {started && (
        <div style={{ background: "white", borderTop: "1px solid #E2E8F0", padding: "12px 16px", flexShrink: 0 }}>
          <div style={{ maxWidth: 720, margin: "0 auto", display: "flex", gap: 10, alignItems: "flex-end" }}>
            <textarea ref={inputRef} value={input} onChange={e => setInput(e.target.value)} onKeyDown={handleKey}
              placeholder={isDone ? "Sessão concluída. Exporte o relatório acima." : "Digite sua resposta... (Enter para enviar)"}
              disabled={loading || isDone} rows={1}
              style={{ flex: 1, resize: "none", border: "1px solid #E2E8F0", borderRadius: 10, padding: "10px 14px", fontSize: 14, fontFamily: "inherit", outline: "none", lineHeight: 1.5, background: isDone ? "#F8F9FA" : "white", color: "#1a2332" }}
              onFocus={e => { if (!isDone) e.target.style.borderColor = "#0040B0"; }}
              onBlur={e => e.target.style.borderColor = "#E2E8F0"} />
            <button onClick={sendMessage} disabled={loading || !input.trim() || isDone}
              style={{ background: loading || !input.trim() || isDone ? "#E2E8F0" : "#0040B0", color: loading || !input.trim() || isDone ? "#94A3B8" : "white", border: "none", borderRadius: 10, width: 42, height: 42, cursor: "pointer", fontSize: 18, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              ↑
            </button>
          </div>
          <div style={{ maxWidth: 720, margin: "6px auto 0", fontSize: 11, color: "#94A3B8", textAlign: "center" }}>
            Enter para enviar · Shift+Enter para nova linha
          </div>
        </div>
      )}

      <style>{`@keyframes pulse{0%,100%{opacity:.4;transform:scale(1)}50%{opacity:1;transform:scale(1.3)}}textarea::-webkit-scrollbar{display:none}`}</style>
    </div>
  );
}
