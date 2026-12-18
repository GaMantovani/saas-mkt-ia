import crypto from "node:crypto";

/**
 * Calcula o hash SHA-256 determinístico do conteúdo da peça (legenda + headline + media_url).
 * Qualquer alteração invalida automaticamente revisões/aprovações anteriores (Etapa 1 - revisoes_peca).
 */
export function computePieceContentHash(input: {
  legenda: string;
  headline_imagem: string;
  media_url: string;
}): string {
  const normalized = [
    (input.legenda || "").trim(),
    (input.headline_imagem || "").trim(),
    (input.media_url || "").trim(),
  ].join("||");
  return crypto.createHash("sha256").update(normalized, "utf8").digest("hex");
}

/**
 * Portado 1:1 de B1-agentic-ads-studio/backend/app/core/executor.py -> canonical_payload_hash
 */
export function canonicalPayloadHash(payload: Record<string, unknown>): string {
  const sortObj = (val: unknown): unknown => {
    if (Array.isArray(val)) return val.map(sortObj);
    if (val && typeof val === "object") {
      return Object.keys(val as Record<string, unknown>)
        .sort()
        .reduce<Record<string, unknown>>((acc, key) => {
          acc[key] = sortObj((val as Record<string, unknown>)[key]);
          return acc;
        }, {});
    }
    return val;
  };
  const serialized = JSON.stringify(sortObj(payload));
  return crypto.createHash("sha256").update(serialized, "utf8").digest("hex");
}

export function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString("hex")}`;
}
