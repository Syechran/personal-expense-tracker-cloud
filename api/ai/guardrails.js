export const OFF_TOPIC_REPLY =
  "Maaf, aku khusus membantu soal keuangan pribadi dan fitur aplikasi Keuangan Pribadi. Aku belum bisa membantu topik coding/HTML atau topik umum lainnya. Mau aku bantu analisis pengeluaran, kategori paling boros, atau rencana tabunganmu?";

const OFF_TOPIC_MESSAGE_PATTERNS = [
  /```/,
  /<\s*\/?\s*(?:html|head|body|div|span|style|script|section|main|header|footer|p|h[1-6]|button|form|input)\b/i,
  /\b(?:buatkan|bikin|bikinin|membuat|membikin|tulis(?:kan)?|contohkan|ajari)\b[\s\S]{0,120}\b(?:html|css|javascript|js|react|node|php|python|kode|program|script|website|web|coding|ngoding)\b/i,
  /\b(?:center(?:kan)?|tengah(?:kan)?)\b[\s\S]{0,80}\b(?:div|html|css|elemen|element)\b/i,
  /\b(?:buatkan|bikin|bikinin|membuat|tulis(?:kan)?|contohkan|ajari)\b[\s\S]{0,120}\b(?:resep|puisi|politik|sepak bola|cuaca|horoskop|cerita fiksi)\b/i,
];

const OFF_TOPIC_TOPIC_PATTERN =
  /\b(?:resep|masak(?:an)?|puisi|politik|presiden|sepak bola|cuaca|horoskop|cerita fiksi|film|lagu|html|css|javascript|coding|ngoding)\b/i;

const FINANCE_HINT_PATTERN =
  /\b(?:keuangan|finansial|ekonomi|uang|saldo|tabung(?:an)?|nabung|menabung|hemat|pengeluaran|pemasukan|budget|anggaran|investasi|utang|hutang|pajak|asuransi|gaji|penghasilan|belanja|kategori|transaksi|rekening|cashflow|cash flow|harga|biaya)\b/i;

const OFF_TOPIC_REPLY_PATTERNS = [
  /```/,
  /<\s*\/?\s*(?:html|head|body|div|span|style|script|section|main|header|footer|p|h[1-6]|button|form|input)\b/i,
  /\b(?:display\s*:\s*(?:flex|grid)|justify-content\s*:|align-items\s*:|flexbox|grid-template)\b/i,
  /\b(?:function|const|let|var)\s+[A-Za-z_$][\w$]*\s*(?:=|\()/,
];

export function isOffTopicMessage(message) {
  const text = String(message || "");

  if (OFF_TOPIC_MESSAGE_PATTERNS.some((pattern) => pattern.test(text))) {
    return true;
  }

  return (
    OFF_TOPIC_TOPIC_PATTERN.test(text) && !FINANCE_HINT_PATTERN.test(text)
  );
}

export function isOffTopicReply(reply) {
  if (!reply) return false;

  const text = String(reply);

  if (OFF_TOPIC_REPLY_PATTERNS.some((pattern) => pattern.test(text))) {
    return true;
  }

  return (
    OFF_TOPIC_TOPIC_PATTERN.test(text) && !FINANCE_HINT_PATTERN.test(text)
  );
}
