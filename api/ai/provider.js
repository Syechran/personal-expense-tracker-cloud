const DEFAULT_MODELS = {
  gemini: "gemini-2.5-flash",
  deepseek: "deepseek-chat",
  mock: "mock",
};

const SUPPORTED_PROVIDERS = new Set(["gemini", "deepseek", "mock"]);

export class AiProviderError extends Error {
  constructor(message, statusCode = 502) {
    super(message);
    this.name = "AiProviderError";
    this.statusCode = statusCode;
  }
}

function integerEnv(name, fallback, min, max) {
  const parsed = Number.parseInt(process.env[name] || "", 10);

  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(Math.max(parsed, min), max);
}

export function getAiConfig() {
  const provider = String(process.env.AI_PROVIDER || "gemini")
    .trim()
    .toLowerCase();
  const apiKey = String(process.env.AI_API_KEY || "").trim();
  const model = String(
    process.env.AI_MODEL || DEFAULT_MODELS[provider] || ""
  ).trim();
  const enabledFlag = process.env.AI_ENABLED === "true";
  const isMock = provider === "mock" && process.env.NODE_ENV !== "production";
  const isSupported = SUPPORTED_PROVIDERS.has(provider);
  const enabled =
    enabledFlag &&
    isSupported &&
    (isMock || (provider !== "mock" && Boolean(apiKey)));

  return {
    enabled,
    enabledFlag,
    provider,
    apiKey,
    model,
    isMock,
    dailyLimit: integerEnv("AI_DAILY_LIMIT", 20, 1, 100),
    maxOutputTokens: integerEnv("AI_MAX_OUTPUT_TOKENS", 700, 100, 2000),
    timeoutMs: integerEnv("AI_TIMEOUT_MS", 45_000, 5_000, 120_000),
  };
}

export function aiDisabledMessage(config) {
  if (!config.enabledFlag) {
    return "AI belum diaktifkan. Set AI_ENABLED=true dan konfigurasi provider.";
  }

  if (config.provider === "mock" && process.env.NODE_ENV === "production") {
    return "Provider mock tidak tersedia di production.";
  }

  if (!SUPPORTED_PROVIDERS.has(config.provider)) {
    return "Provider AI tidak didukung. Gunakan gemini atau deepseek.";
  }

  if (!config.apiKey) {
    return "AI_API_KEY belum diisi.";
  }

  return "AI belum siap.";
}

async function fetchWithTimeout(url, options, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (error) {
    if (error.name === "AbortError") {
      throw new AiProviderError("Waktu permintaan AI habis.", 504);
    }
    throw new AiProviderError("Tidak bisa menghubungi provider AI.", 502);
  } finally {
    clearTimeout(timer);
  }
}

async function readJsonResponse(response) {
  try {
    return await response.json();
  } catch {
    throw new AiProviderError("Respons provider AI tidak valid.", 502);
  }
}

async function generateGeminiReply({ system, messages, config }) {
  const contents = messages.map((message) => ({
    role: message.role === "assistant" ? "model" : "user",
    parts: [{ text: message.content }],
  }));

  const response = await fetchWithTimeout(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      config.model
    )}:generateContent?key=${encodeURIComponent(config.apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents,
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: config.maxOutputTokens,
        },
      }),
    },
    config.timeoutMs
  );

  const data = await readJsonResponse(response);

  if (!response.ok) {
    throw new AiProviderError(`Provider AI menolak permintaan (${response.status}).`, 502);
  }

  const text = (data.candidates?.[0]?.content?.parts || [])
    .map((part) => part.text || "")
    .join("")
    .trim();

  if (!text) {
    throw new AiProviderError("Provider AI mengembalikan jawaban kosong.", 502);
  }

  return text;
}

async function generateDeepSeekReply({ system, messages, config }) {
  const response = await fetchWithTimeout(
    "https://api.deepseek.com/chat/completions",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: config.model,
        messages: [{ role: "system", content: system }, ...messages],
        temperature: 0.4,
        max_tokens: config.maxOutputTokens,
      }),
    },
    config.timeoutMs
  );

  const data = await readJsonResponse(response);

  if (!response.ok) {
    throw new AiProviderError(`Provider AI menolak permintaan (${response.status}).`, 502);
  }

  const text = String(data.choices?.[0]?.message?.content || "").trim();

  if (!text) {
    throw new AiProviderError("Provider AI mengembalikan jawaban kosong.", 502);
  }

  return text;
}

function generateMockReply(summary) {
  const { last30Days, totalBalanceAllTime, categories } = summary;
  const topCategory = categories[0]?.name || "belum ada";

  return [
    "[Mode mock] Ini jawaban lokal untuk pengujian UI, bukan dari provider AI.",
    `Total saldo: Rp${Number(totalBalanceAllTime).toLocaleString("id-ID")}.`,
    `30 hari terakhir: pemasukan Rp${Number(last30Days.income).toLocaleString("id-ID")}, pengeluaran Rp${Number(last30Days.expenses).toLocaleString("id-ID")}, net Rp${Number(last30Days.net).toLocaleString("id-ID")}.`,
    `Kategori pengeluaran terbesar: ${topCategory}.`,
    "Isi AI_API_KEY dan set AI_PROVIDER=gemini atau deepseek untuk jawaban AI sungguhan.",
  ].join("\n");
}

export async function generateAiReply({ system, messages, summary, config }) {
  if (config.isMock) {
    return generateMockReply(summary);
  }

  if (config.provider === "gemini") {
    return generateGeminiReply({ system, messages, config });
  }

  if (config.provider === "deepseek") {
    return generateDeepSeekReply({ system, messages, config });
  }

  throw new AiProviderError("Provider AI tidak didukung.", 503);
}
