import crypto from "node:crypto";
import { canonicalPayloadHash, makeId } from "../hash";
import {
  CampanhaAds,
  MarcaFicha,
  MutationActionType,
  PecaConteudo,
  PropostaAcaoAds,
} from "../types";
import { loadAgenticAdsRemixPrompts } from "../upstream-bridge";

const PROPOSAL_TOKEN_TTL_SEC = 10 * 60;

// Segredo efêmero em memória para ambiente local/demo caso PROPOSAL_TOKEN_SECRET não esteja definido no .env
const EPHEMERAL_DEV_SECRET = crypto.randomBytes(32).toString("hex");

function getProposalSecret(): string {
  const envSecret = process.env.PROPOSAL_TOKEN_SECRET || "";
  if (envSecret.length >= 32) return envSecret;
  return EPHEMERAL_DEV_SECRET;
}

export const ProposalTokenService = {
  sign(params: {
    actor: string;
    provider: string;
    accountId: string;
    action: MutationActionType;
    payloadHash: string;
    stateHash: string;
    issuedAt?: number;
  }): { token: string; issuedAt: number } {
    const issuedAt = params.issuedAt ?? Math.floor(Date.now() / 1000);
    const canonical = [
      params.actor,
      params.provider,
      params.accountId,
      params.action,
      params.payloadHash,
      params.stateHash,
      String(issuedAt),
    ].join("|");

    const mac = crypto
      .createHmac("sha256", getProposalSecret())
      .update(canonical, "utf8")
      .digest("hex");

    return {
      token: `prop1_${issuedAt}_${mac}`,
      issuedAt,
    };
  },

  verify(params: {
    token: string;
    actor: string;
    provider: string;
    accountId: string;
    action: MutationActionType;
    payloadHash: string;
    stateHash: string;
    now?: number;
  }): { valid: boolean; reason?: string } {
    if (!params.token.startsWith("prop1_")) {
      return { valid: false, reason: "invalid-format" };
    }
    const parts = params.token.split("_");
    if (parts.length !== 3) {
      return { valid: false, reason: "invalid-format" };
    }
    const issuedAt = Number(parts[1]);
    if (!Number.isFinite(issuedAt)) {
      return { valid: false, reason: "invalid-timestamp" };
    }
    const now = params.now ?? Math.floor(Date.now() / 1000);
    if (now - issuedAt > PROPOSAL_TOKEN_TTL_SEC) {
      return { valid: false, reason: "expired" };
    }

    const expected = this.sign({
      actor: params.actor,
      provider: params.provider,
      accountId: params.accountId,
      action: params.action,
      payloadHash: params.payloadHash,
      stateHash: params.stateHash,
      issuedAt,
    });

    const a = Buffer.from(parts[2], "utf8");
    const b = Buffer.from(expected.token.split("_")[2], "utf8");
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return { valid: false, reason: "bad-signature" };
    }
    return { valid: true };
  },
};

/**
 * Avaliador Autopilot Zero-Touch (Plai.io "Optimize for Me" + Agentic Ads Studio AutoModePolicy):
 * - Quando autopilot_ativo = true e o valor está dentro do teto diário do cliente, EXECUTA SOZINHO (mode: 'auto')!
 * - Só bloqueia em 'manual' se ultrapassar o teto de segurança do cliente ou se o Kill-Switch estiver ligado.
 */
export function evaluateAdMutationGuardrails(params: {
  ficha: MarcaFicha;
  action: MutationActionType;
  payload: Record<string, unknown>;
  killSwitchActive: boolean;
  todayActionCount?: number;
}): {
  okAuto: boolean;
  mode: "manual" | "auto";
  reason: string;
  overBudgetCeiling: boolean;
  lgpdRestrictedMode: boolean;
} {
  const { ficha, payload, killSwitchActive, todayActionCount = 0 } = params;

  if (killSwitchActive || process.env.ADS_MUTATION_KILL_SWITCH === "true") {
    return {
      okAuto: false,
      mode: "manual",
      reason: "kill-switch-engaged (Pausa global acionada pelo usuário)",
      overBudgetCeiling: false,
      lgpdRestrictedMode: ficha.lgpd_saude_restrito,
    };
  }

  const requestedBudgetBrl = Number(
    payload.new_daily_budget_brl ?? payload.daily_budget_brl ?? 0
  );
  const overCeiling =
    requestedBudgetBrl > 0 && requestedBudgetBrl > ficha.orcamento_diario_teto_brl;

  if (overCeiling) {
    return {
      okAuto: false,
      mode: "manual",
      reason: `budget-over-ceiling (Solicitado R$ ${requestedBudgetBrl}/dia > Teto de proteção R$ ${ficha.orcamento_diario_teto_brl}/dia)`,
      overBudgetCeiling: true,
      lgpdRestrictedMode: ficha.lgpd_saude_restrito,
    };
  }

  if (todayActionCount >= 15) {
    return {
      okAuto: false,
      mode: "manual",
      reason: "daily-actions-over-ceiling (Limite diário de segurança atingido)",
      overBudgetCeiling: false,
      lgpdRestrictedMode: ficha.lgpd_saude_restrito,
    };
  }

  if (ficha.autopilot_ativo) {
    return {
      okAuto: true,
      mode: "auto",
      reason: `autopilot-zero-touch (Auto-aprovado pelo Agente Ícaro dentro do teto R$ ${ficha.orcamento_diario_teto_brl}/dia${
        ficha.lgpd_saude_restrito ? " + Firewall CAPI LGPD ativo" : ""
      })`,
      overBudgetCeiling: false,
      lgpdRestrictedMode: ficha.lgpd_saude_restrito,
    };
  }

  return {
    okAuto: false,
    mode: "manual",
    reason: "autopilot-disabled-for-client (Modo supervisão manual escolhido pelo cliente)",
    overBudgetCeiling: false,
    lgpdRestrictedMode: ficha.lgpd_saude_restrito,
  };
}

export function buildAdRemixProposalFromApprovedPiece(params: {
  peca: PecaConteudo;
  ficha: MarcaFicha;
  plataforma: "Meta Ads" | "Google Ads";
  orcamentoDiarioBrl: number;
  killSwitchActive: boolean;
}): {
  proposta: PropostaAcaoAds;
  previewCampanha: Omit<CampanhaAds, "id" | "criado_em">;
  upstreamPromptLoaded: boolean;
  canAutoExecute: boolean;
} {
  const { peca, ficha, plataforma, orcamentoDiarioBrl, killSwitchActive } = params;
  const remixTemplates = loadAgenticAdsRemixPrompts();

  const blueprintEstilo =
    plataforma === "Meta Ads"
      ? "Authority Hook -> Mini-LP Ética -> Recepção IA 30s (Autopilot Ad Remix)"
      : "High-Intent Local Search RSA -> Mini-LP + Google Maps 4.9★ (Autopilot Ad Remix)";

  const firstParagraph =
    peca.legenda
      .split("\n")
      .map((l) => l.trim())
      .find((l) => l.length > 25) || peca.titulo;

  const copyAnuncio = `${peca.headline_imagem || peca.titulo} — ${firstParagraph.slice(
    0,
    180
  )} (${ficha.registro_conselho})`;

  const landingPageUrl = `/site/${ficha.slug}`;
  const objetivo = ficha.lgpd_saude_restrito
    ? `Agendamentos via Mini-LP (${landingPageUrl}) + Firewall Freshpaint LGPD`
    : `Conversão Direta via Mini-LP (${landingPageUrl}) + Recepção IA 30s`;

  const nomeCampanha = `[Autopilot IA] ${plataforma} — ${peca.titulo.slice(0, 44)}`;

  const payload: Record<string, unknown> = {
    source_piece_id: peca.id,
    source_content_hash: peca.content_hash,
    campaign_name: nomeCampanha,
    platform: plataforma,
    daily_budget_brl: orcamentoDiarioBrl,
    amount_micros: Math.round(orcamentoDiarioBrl * 1_000_000),
    objective: objetivo,
    blueprint_framework: blueprintEstilo,
    ad_copy: copyAnuncio,
    landing_page_url: landingPageUrl,
    media_url: peca.media_url,
    lgpd_contextual_only: ficha.lgpd_saude_restrito,
    upstream_remix_engine: remixTemplates.loadedFromUpstream,
  };

  const payloadHash = canonicalPayloadHash(payload);
  const guardrail = evaluateAdMutationGuardrails({
    ficha,
    action: "campaign.create",
    payload,
    killSwitchActive,
  });

  const proposta: PropostaAcaoAds = {
    id: makeId("prop"),
    cliente_id: ficha.id,
    campanha_id: null,
    plataforma,
    acao: "campaign.create",
    titulo_acao: `${
      guardrail.okAuto ? "[Auto-Lançado IA]" : "[Retido pelo Teto]"
    } ${plataforma}: "${peca.titulo.slice(0, 38)}" (R$ ${orcamentoDiarioBrl}/dia)`,
    justificativa_ia: `Peça auditada (${ficha.conselho}, hash ${peca.content_hash.slice(
      0,
      10
    )}) conectada automaticamente à Mini-LP ${landingPageUrl} via Ad Remix Engine.`,
    payload,
    payload_hash: payloadHash,
    modo_avaliado: guardrail.mode,
    motivo_guardrail: guardrail.reason,
    status: "pendente_humano",
    proposal_token: null,
    assinado_por: null,
    criado_em: new Date().toISOString(),
    executado_em: null,
  };

  return {
    proposta,
    previewCampanha: {
      cliente_id: ficha.id,
      peca_origem_id: peca.id,
      plataforma,
      nome_campanha: nomeCampanha,
      objetivo,
      status: "ativa",
      orcamento_diario_brl: orcamentoDiarioBrl,
      gasto_acumulado_brl: 0,
      impressoes: 0,
      cliques: 0,
      leads_gerados: 0,
      agendamentos_reais: 0,
      fechamentos_reais: 0,
      blueprint_estilo: blueprintEstilo,
      copy_anuncio: copyAnuncio,
      landing_page_url: landingPageUrl,
      lgpd_modo_contextual: ficha.lgpd_saude_restrito,
    },
    upstreamPromptLoaded: remixTemplates.loadedFromUpstream,
    canAutoExecute: guardrail.okAuto,
  };
}
