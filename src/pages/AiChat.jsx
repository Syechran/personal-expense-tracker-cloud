import { useEffect, useRef, useState } from "react";
import { Send, Sparkles, UserRound } from "lucide-react";
import { apiFetch } from "../api";

const SUGGESTIONS = [
  "Analisis pengeluaran saya 30 hari terakhir.",
  "Kategori apa yang paling boros?",
  "Apakah saya bisa menabung bulan ini?",
];

export default function AiChat({ messages, setMessages }) {
  const [config, setConfig] = useState(null);
  const [isCheckingConfig, setIsCheckingConfig] = useState(true);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [remaining, setRemaining] = useState(null);
  const [error, setError] = useState("");
  const messagesEndRef = useRef(null);

  useEffect(() => {
    let isCancelled = false;

    apiFetch("/api/ai/status")
      .then((result) => {
        if (isCancelled) return;

        setConfig(result.data);
        setRemaining(result.data.remaining ?? result.data.dailyLimit ?? null);
      })
      .catch((requestError) => {
        if (!isCancelled) setError(requestError.message);
      })
      .finally(() => {
        if (!isCancelled) setIsCheckingConfig(false);
      });

    return () => {
      isCancelled = true;
    };
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isSending, error]);

  const sendMessage = async (text = input) => {
    const content = String(text || "").trim();

    if (!content || isSending || !config?.enabled) return;

    if (remaining === 0) {
      setError("Kuota AI harian habis. Coba lagi besok.");
      return;
    }

    const history = messages.slice(-6).map((message) => ({
      role: message.role,
      content: message.content,
    }));

    setMessages((previous) => [
      ...previous,
      { role: "user", content },
    ]);
    setInput("");
    setIsSending(true);
    setError("");

    try {
      const result = await apiFetch("/api/ai/chat", {
        method: "POST",
        body: JSON.stringify({ message: content, history }),
      });

      setMessages((previous) => [
        ...previous,
        { role: "assistant", content: result.data.reply },
      ]);

      if (typeof result.data.remaining === "number") {
        setRemaining(result.data.remaining);
      }
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSending(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    sendMessage();
  };

  const handleKeyDown = (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  };

  const isReady = config?.enabled === true;
  const isInputDisabled =
    !isReady || isSending || isCheckingConfig || remaining === 0;

  return (
    <div className="screen-content ai-screen">
      <header className="header ai-header">
        <h1>AI Assistant</h1>
        <p className="ai-subtitle">
          Khusus konsultasi keuangan berdasarkan transaksi 30 hari terakhirmu.
        </p>
      </header>

      {isCheckingConfig ? (
        <div className="ai-status-card">
          <Sparkles size={28} />
          <h2>Memeriksa AI...</h2>
        </div>
      ) : !isReady ? (
        <div className="ai-status-card">
          <Sparkles size={28} />
          <h2>AI belum aktif</h2>
          <p>
            {config?.message ||
              error ||
              "Konfigurasi AI belum tersedia di server."}
          </p>
          <p className="ai-status-hint">
            Isi `AI_ENABLED=true`, `AI_PROVIDER`, dan `AI_API_KEY` di environment
            server, lalu restart backend.
          </p>
        </div>
      ) : (
        <>
          <div className="ai-messages">
            {messages.length === 0 && (
              <div className="ai-welcome">
                <div className="ai-welcome-icon">
                  <Sparkles size={26} />
                </div>
                <h2>Halo, aku asisten keuanganmu</h2>
                <p>
                  Aku khusus membahas keuangan pribadi dan fitur aplikasi ini.
                  Aku bisa membantu membaca pengeluaran 30 hari terakhir,
                  mencari kategori yang paling boros, dan menghitung kemampuan
                  menabung. Topik di luar keuangan akan diarahkan kembali.
                  Ringkasan data akan dikirim ke provider AI.
                </p>
                <div className="ai-suggestions">
                  {SUGGESTIONS.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      className="ai-suggestion"
                      onClick={() => sendMessage(suggestion)}
                      disabled={isSending || remaining === 0}
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((message, index) => (
              <div
                className={`ai-message ${message.role}`}
                key={`${message.role}-${index}`}
              >
                <div className="ai-message-avatar">
                  {message.role === "assistant" ? (
                    <Sparkles size={16} />
                  ) : (
                    <UserRound size={16} />
                  )}
                </div>
                <div className="ai-bubble">{message.content}</div>
              </div>
            ))}

            {isSending && (
              <div className="ai-message assistant">
                <div className="ai-message-avatar">
                  <Sparkles size={16} />
                </div>
                <div className="ai-bubble ai-typing">
                  <span />
                  <span />
                  <span />
                </div>
              </div>
            )}

            {error && <p className="ai-error">{error}</p>}
            <div ref={messagesEndRef} />
          </div>

          <form className="ai-composer" onSubmit={handleSubmit}>
            <textarea
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                remaining === 0
                  ? "Kuota AI hari ini habis."
                  : "Tanya soal keuanganmu..."
              }
              rows={1}
              maxLength={1000}
              disabled={isInputDisabled}
            />
            <button
              type="submit"
              className="ai-send"
              disabled={isInputDisabled || !input.trim()}
              aria-label="Kirim pesan"
            >
              <Send size={18} />
            </button>
          </form>

          <p className="ai-disclaimer">
            AI bisa salah. Ini saran umum, bukan nasihat keuangan profesional.
            {typeof remaining === "number" && (
              <> Sisa kuota hari ini: {remaining}.</>
            )}
          </p>
        </>
      )}
    </div>
  );
}
