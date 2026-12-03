import { Router } from "express";
import rateLimit from "express-rate-limit";
import { pool } from "../db.js";
import {
  AiProviderError,
  aiDisabledMessage,
  generateAiReply,
  getAiConfig,
} from "../ai/provider.js";
import {
  buildFinancialSummary,
  buildSystemPrompt,
} from "../ai/context.js";
import {
  OFF_TOPIC_REPLY,
  isOffTopicMessage,
  isOffTopicReply,
} from "../ai/guardrails.js";

const router = Router();

const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  keyGenerator: (req) => String(req.userId),
  message: {
    status: "Error",
    message: "Terlalu banyak permintaan AI. Tunggu sebentar lalu coba lagi.",
  },
});

router.get("/status", async (req, res) => {
  const config = getAiConfig();
  const usageResult = config.enabled
    ? await pool.query(
        `SELECT message_count
         FROM ai_usage
         WHERE user_id = $1 AND usage_date = CURRENT_DATE`,
        [req.userId]
      )
    : { rows: [] };
  const used = Number(usageResult.rows[0]?.message_count || 0);

  return res.json({
    status: "Success",
    data: {
      enabled: config.enabled,
      provider: config.provider,
      dailyLimit: config.dailyLimit,
      used,
      remaining: Math.max(0, config.dailyLimit - used),
      message: config.enabled ? null : aiDisabledMessage(config),
    },
  });
});

router.post("/chat", aiLimiter, async (req, res) => {
  const config = getAiConfig();

  if (!config.enabled) {
    return res.status(503).json({
      status: "Error",
      message: aiDisabledMessage(config),
    });
  }

  const message = String(req.body?.message || "").trim();

  if (!message) {
    return res.status(400).json({
      status: "Error",
      message: "Pesan AI tidak boleh kosong.",
    });
  }

  if (message.length > 1000) {
    return res.status(400).json({
      status: "Error",
      message: "Pesan AI maksimal 1000 karakter.",
    });
  }

  if (isOffTopicMessage(message)) {
    return res.json({
      status: "Success",
      data: { reply: OFF_TOPIC_REPLY },
    });
  }

  const rawHistory = Array.isArray(req.body?.history)
    ? req.body.history
    : [];

  const history = rawHistory
    .filter(
      (item) =>
        item &&
        (item.role === "user" || item.role === "assistant") &&
        typeof item.content === "string" &&
        item.content.trim()
    )
    .slice(-6)
    .map((item) => ({
      role: item.role,
      content: item.content.trim().slice(0, 2000),
    }));

  const quotaResult = await pool.query(
    `INSERT INTO ai_usage (user_id, usage_date, message_count)
     VALUES ($1, CURRENT_DATE, 1)
     ON CONFLICT (user_id, usage_date)
     DO UPDATE SET message_count = ai_usage.message_count + 1
     WHERE ai_usage.message_count < $2
     RETURNING message_count`,
    [req.userId, config.dailyLimit]
  );

  if (quotaResult.rowCount === 0) {
    return res.status(429).json({
      status: "Error",
      message: `Kuota AI harian habis (${config.dailyLimit} pesan). Coba lagi besok.`,
    });
  }

  const used = quotaResult.rows[0].message_count;

  try {
    const summary = await buildFinancialSummary(req.userId);
    const system = buildSystemPrompt(summary);
    const reply = await generateAiReply({
      system,
      messages: [...history, { role: "user", content: message }],
      summary,
      config,
    });
    const safeReply = isOffTopicReply(reply) ? OFF_TOPIC_REPLY : reply;

    if (safeReply !== reply) {
      console.warn("[ai] Jawaban di luar topik diblokir.");
    }

    return res.json({
      status: "Success",
      data: {
        reply: safeReply,
        remaining: Math.max(0, config.dailyLimit - used),
      },
    });
  } catch (error) {
    const statusCode =
      error instanceof AiProviderError ? error.statusCode : 500;

    console.error(
      `[ai] Gagal membuat jawaban (${config.provider}):`,
      error.message
    );

    return res.status(statusCode).json({
      status: "Error",
      message:
        statusCode === 504
          ? "AI terlalu lama merespons. Coba lagi."
          : "AI sedang tidak tersedia. Coba lagi nanti.",
    });
  }
});

export default router;
