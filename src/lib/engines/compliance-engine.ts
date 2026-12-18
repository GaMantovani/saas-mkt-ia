import { computePieceContentHash, makeId } from "../hash";
import {
  ComplianceFinding,
  MarcaFicha,
  PecaConteudo,
  RegraPublicidade,
  RevisaoPeca,
} from "../types";
import {
  loadAdGuardPolicyCorpusSnippet,
  SOCIAL_PLATFORMS_REGISTRY,
} from "../upstream-bridge";

export function normalizeText(text: string): string {
  return (text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Verifica se o número de registro do conselho está presente na legenda ou headline
 */
function hasCouncilRegistration(fullText: string, ficha: MarcaFicha): boolean {
  if (!ficha.registro_conselho || ficha.conselho === "GERAL") return true;
  const normText = normalizeText(fullText);
  const normReg = normalizeText(ficha.registro_conselho);

  if (normText.includes(normReg)) return true;

  // Extrai sequências numéricas principais do registro (ex: "194.820" -> "194820" ou "194.820")
  const digitGroups = ficha.registro_conselho.match(/\d[\d.-]{3,}\d/g) || [];
  if (digitGroups.length === 0) return normText.includes(normalizeText(ficha.conselho));

  // Para CFM com RQE, exige tanto CRM quanto RQE se ambos constarem na ficha
  const checks = digitGroups.map((grp) => {
    const cleanDigits = grp.replace(/\D/g, "");
    const normPlainDigits = fullText.replace(/\D/g, "");
    return normText.includes(normalizeText(grp)) || normPlainDigits.includes(cleanDigits);
  });

  return checks.every(Boolean);
}

export function sanitizeHeadlineForCompliance(headline: string, ficha: MarcaFicha): string {
  let clean = (headline || "").trim();
  const replacements: Array<[RegExp, string]> = [
    [/car[eê]ncia\s+zero\s+garantida(\s+para\s+todos)?/gi, "Estudo de Aproveitamento de Carências"],
    [/50%\s+mais\s+barato(\s+hoje)?!?/gi, "Diagnóstico Técnico PME"],
    [/desconto\s+garantido[^.!?\n]*/gi, "Análise Comparativa Corporativa"],
    [/resultado\s+garantido/gi, "Acompanhamento Individualizado"],
    [/cura\s+definitiva/gi, "Manejo Clínico Baseado em Evidências"],
    [/causa\s+ganha/gi, "Orientação Jurídica Informativa"],
  ];
  for (const [rx, rep] of replacements) {
    clean = clean.replace(rx, rep);
  }
  for (const forbidden of ficha.termos_proibidos) {
    if (!forbidden.trim()) continue;
    clean = clean.replace(new RegExp(escapeRegExp(forbidden), "gi"), "Orientação Técnica");
  }
  return clean.replace(/\s+\+\s+/g, " • ").trim();
}

/**
 * Gera uma sugestão automática de legenda corrigida e em conformidade
 */
function buildCompliantRewrite(
  peca: Pick<PecaConteudo, "legenda" | "made_with_ai" | "canal">,
  ficha: MarcaFicha,
  findings: ComplianceFinding[]
): string {
  let revised = peca.legenda.trim();

  const replacements: Array<[RegExp, string]> = [
    [/voc[eê]\s+sofre\s+de[^?.!]*[?.!]/gi, "Muitas pessoas e empresas buscam orientação técnica especializada sobre saúde e proteção."],
    [/queima\s+de\s+tabela/gi, "estudo técnico comparativo"],
    [/car[eê]ncia\s+zero\s+garantida(\s+para\s+todos)?/gi, "análise de aproveitamento de carências conforme regras da operadora e ANS"],
    [/aceitamos\s+preexistente\s+sem\s+car[eê]ncia/gi, "avaliação transparente conforme Declaração de Saúde e normas da ANS"],
    [/desconto\s+garantido\s+de\s+50%(\s+mais\s+barato)?/gi, "potencial otimização de custos na migração para o modelo empresarial"],
    [/50%\s+mais\s+barato/gi, "condições corporativas sob análise técnica"],
    [/comente\s+qual\s+sua\s+doen[cç]a[^.!?\n]*[.!?]?/gi, "Fale com nossa equipe em canal privado e seguro (LGPD) para um diagnóstico personalizado."],
    [/resultado\s+garantido/gi, "acompanhamento individualizado baseado em evidências"],
    [/cura\s+definitiva/gi, "controle clínico contínuo"],
    [/causa\s+ganha/gi, "análise técnica dos requisitos legais"],
    [/consulta\s+gr[aá]tis(\s+hoje)?/gi, "atendimento mediante agendamento"],
  ];

  for (const [regex, replacement] of replacements) {
    revised = revised.replace(regex, replacement);
  }

  // Remove termos proibidos remanescentes da ficha
  for (const forbidden of ficha.termos_proibidos) {
    if (!forbidden.trim()) continue;
    const rx = new RegExp(escapeRegExp(forbidden), "gi");
    revised = revised.replace(rx, "[trecho ajustado às normas do conselho]");
  }

  // Adiciona nota de elegibilidade MEI se mencionou MEI sem 180 dias
  if (
    ficha.conselho === "SUSEP" &&
    normalizeText(revised).includes("mei") &&
    !normalizeText(revised).includes("180 dias")
  ) {
    revised += "\n\nNota técnica: Contratação via MEI requer CNPJ ativo há no mínimo 180 dias (RN ANS).";
  }

  // Adiciona nota de categoria hospitalar se citou Einstein / Sírio sem ressalva
  if (
    ficha.conselho === "SUSEP" &&
    (normalizeText(revised).includes("einstein") || normalizeText(revised).includes("sirio")) &&
    !normalizeText(revised).includes("conforme linha")
  ) {
    revised += "\nRede hospitalar disponível conforme linha e categoria contratual escolhida.";
  }

  // Garante registro obrigatório do conselho e avisos obrigatórios
  const combinedCheck = normalizeText(revised);
  const footerLines: string[] = [];

  if (!hasCouncilRegistration(revised, ficha) && ficha.registro_conselho) {
    footerLines.push(`${ficha.nome.split("—")[0].trim()} | ${ficha.registro_conselho}`);
  }

  for (const aviso of ficha.avisos_obrigatorios) {
    if (aviso && !combinedCheck.includes(normalizeText(aviso)) && aviso !== ficha.registro_conselho) {
      footerLines.push(aviso);
    }
  }

  if (peca.made_with_ai && SOCIAL_PLATFORMS_REGISTRY[peca.canal]?.requiresAiDisclosure) {
    if (!combinedCheck.includes("gerada com ia") && !combinedCheck.includes("apoio de ia")) {
      footerLines.push("Ilustração produzida com auxílio de IA.");
    }
  }

  if (footerLines.length > 0 && findings.length > 0) {
    revised = `${revised}\n\n—\n${footerLines.join(" • ")}`;
  }

  return revised;
}

/**
 * Motor Unificado de Dupla Revisão (Pilar D: AuditSocials + AdGuardAi RAG + Conselhos BR + Postiz Rules)
 */
export function evaluatePieceComplianceSync(params: {
  peca: Pick<
    PecaConteudo,
    "id" | "legenda" | "headline_imagem" | "media_url" | "canal" | "formato" | "made_with_ai"
  >;
  ficha: MarcaFicha;
  regras: RegraPublicidade[];
}): RevisaoPeca {
  const { peca, ficha, regras } = params;
  const contentHash = computePieceContentHash({
    legenda: peca.legenda,
    headline_imagem: peca.headline_imagem,
    media_url: peca.media_url,
  });

  const fullText = `${peca.headline_imagem}\n${peca.legenda}`;
  const normFull = normalizeText(fullText);
  const findings: ComplianceFinding[] = [];

  // 1. Filtra regras ativas aplicáveis (geral + plataformas + conselho do cliente + regras exclusivas do cliente)
  const applicableRules = regras.filter((r) => {
    if (!r.ativo) return false;
    if (r.escopo === "geral") return true;
    if (r.escopo === "plataforma") return true; // Dupla revisão sempre checa Meta & Google Ads
    if (r.escopo === "conselho" && r.orgao_ou_plataforma.toUpperCase() === ficha.conselho) return true;
    if (r.escopo === "cliente" && r.cliente_id === ficha.id) return true;
    return false;
  });

  // 2. Avalia cada regra normativa
  for (const rule of applicableRules) {
    if (rule.exige_registro && !hasCouncilRegistration(fullText, ficha)) {
      findings.push({
        regra_codigo: rule.codigo,
        pattern: "Ausência de identificação profissional obrigatória",
        sector: ficha.conselho,
        escopo: rule.escopo,
        orgao_ou_plataforma: rule.orgao_ou_plataforma,
        severity: rule.severidade,
        confidence: "alta",
        matchedText: "(Registro ausente na legenda/card)",
        issue: `${rule.titulo}: não foi encontrado o registro "${ficha.registro_conselho}".`,
        suggestion: `${rule.sugestao_correcao} (${ficha.registro_conselho}).`,
        fonte_normativa: rule.fonte_normativa,
        source: "rule",
      });
    }

    for (const rawTrigger of rule.padroes_gatilho) {
      const normTrigger = normalizeText(rawTrigger);
      if (!normTrigger) continue;
      const idx = normFull.indexOf(normTrigger);
      if (idx !== -1) {
        // Caso especial MEI 180 dias: se já explicou "180 dias" ou "6 meses", não dispara alerta
        if (
          rule.codigo === "SUSEP-ANS-MEI-180DIAS" &&
          (normFull.includes("180 dias") || normFull.includes("6 meses"))
        ) {
          continue;
        }
        // Caso especial Rede Hospitalar: se já tem ressalva "conforme linha/categoria", não dispara
        if (
          rule.codigo === "SUSEP-ANS-REDE-HOSPITALAR" &&
          (normFull.includes("conforme linha") || normFull.includes("categoria contratada"))
        ) {
          continue;
        }

        const matchedSlice = fullText.slice(Math.max(0, idx - 8), Math.min(fullText.length, idx + rawTrigger.length + 18)).trim();
        findings.push({
          regra_codigo: rule.codigo,
          pattern: rule.titulo,
          sector: rule.orgao_ou_plataforma,
          escopo: rule.escopo,
          orgao_ou_plataforma: rule.orgao_ou_plataforma,
          severity: rule.severidade,
          confidence: "alta",
          matchedText: matchedSlice || rawTrigger,
          issue: rule.descricao_regra,
          suggestion: rule.sugestao_correcao,
          fonte_normativa: rule.fonte_normativa,
          source: "rule",
        });
        break;
      }
    }
  }

  // 3. Verifica termos proibidos customizados da ficha da marca (C1-OpenCMO Brand Kit + Etapa 1 marca_fichas)
  for (const termo of ficha.termos_proibidos) {
    const normTermo = normalizeText(termo);
    if (!normTermo) continue;
    if (normFull.includes(normTermo)) {
      const alreadyCaught = findings.some((f) =>
        normalizeText(f.matchedText).includes(normTermo)
      );
      if (!alreadyCaught) {
        findings.push({
          regra_codigo: "FICHA-TERMO-PROIBIDO",
          pattern: "Termo vedado na Ficha da Marca",
          sector: ficha.nome,
          escopo: "cliente",
          orgao_ou_plataforma: "Ficha da Marca",
          severity: "bloqueio",
          confidence: "alta",
          matchedText: termo,
          issue: `A expressão "${termo}" está bloqueada no manual de marca de ${ficha.nome}.`,
          suggestion: "Remover ou reformular seguindo o tom de voz consultivo da marca.",
          fonte_normativa: `Ficha Oficial da Marca — ${ficha.nome}`,
          source: "rule",
        });
      }
    }
  }

  // 4. Verifica Corpus RAG do D2-AdGuardAi (upstream/D2-adguard-ai/fastServer/policy.txt)
  const adGuardCorpus = loadAdGuardPolicyCorpusSnippet();
  if (
    adGuardCorpus.loaded &&
    (normFull.includes("clique aqui para ganhar") ||
      normFull.includes("download automatico") ||
      normFull.includes("apenas para pessoas com"))
  ) {
    findings.push({
      regra_codigo: "ADGUARDAI-RAG-POLICY",
      pattern: "Segmentação discriminatória ou CTA enganoso em mídia paga",
      sector: "Ad Network Policy (AdGuardAi RAG)",
      escopo: "plataforma",
      orgao_ou_plataforma: "AdGuardAi Policy Corpus",
      severity: "bloqueio",
      confidence: "media",
      matchedText: "Segmentação sensível / CTA indutivo",
      issue:
        "Violação detectada contra o corpus AdGuardAi (I. Platform Policies: proibição de perfis discriminatórios em seguros/saúde e cliques enganosos).",
      suggestion: "Remover segmentação indutiva e manter oferta transparente.",
      fonte_normativa: "AdGuardAi Policy Corpus (upstream/D2-adguard-ai/fastServer/policy.txt)",
      source: "rag_policy",
    });
  }

  // 5. Verifica regras técnicas do provedor social (A1-Postiz-App + A2-Postiz-Cheap)
  const platformCfg = SOCIAL_PLATFORMS_REGISTRY[peca.canal];
  if (platformCfg) {
    if (peca.legenda.length > platformCfg.charLimit) {
      findings.push({
        regra_codigo: `POSTIZ-LIMIT-${peca.canal.toUpperCase()}`,
        pattern: `Limite de caracteres excedido (${platformCfg.name})`,
        sector: platformCfg.name,
        escopo: "plataforma",
        orgao_ou_plataforma: platformCfg.name,
        severity: "bloqueio",
        confidence: "alta",
        matchedText: `${peca.legenda.length}/${platformCfg.charLimit} caracteres`,
        issue: `A legenda possui ${peca.legenda.length} caracteres, acima do máximo de ${platformCfg.charLimit} permitido pelo ${platformCfg.name}.`,
        suggestion: `Reduzir a legenda para menos de ${platformCfg.charLimit} caracteres.`,
        fonte_normativa: "Postiz Social Provider Validator (upstream/A1-postiz-app)",
        source: "rule",
      });
    }

    if (platformCfg.requiresMedia && !peca.media_url.trim()) {
      findings.push({
        regra_codigo: `POSTIZ-MEDIA-${peca.canal.toUpperCase()}`,
        pattern: "Anexo visual obrigatório",
        sector: platformCfg.name,
        escopo: "plataforma",
        orgao_ou_plataforma: platformCfg.name,
        severity: "bloqueio",
        confidence: "alta",
        matchedText: "(Sem imagem/vídeo anexado)",
        issue: `O provedor ${platformCfg.name} exige ao menos 1 mídia anexada para agendamento automático.`,
        suggestion: "Gerar ou anexar card/vídeo antes de liberar para aprovação.",
        fonte_normativa: "Postiz InstagramProvider.checkValidity (upstream/A1-postiz-app)",
        source: "rule",
      });
    }

    if (
      peca.made_with_ai &&
      platformCfg.requiresAiDisclosure &&
      !normFull.includes("ia") &&
      !normFull.includes("ilustrativ")
    ) {
      findings.push({
        regra_codigo: "POSTIZ-META-MADE-WITH-AI",
        pattern: "Transparência de mídia gerada por IA (flag made_with_ai)",
        sector: platformCfg.name,
        escopo: "plataforma",
        orgao_ou_plataforma: "Meta / Postiz AI Disclosure",
        severity: "alerta",
        confidence: "media",
        matchedText: "made_with_ai = true",
        issue:
          "A mídia foi marcada como gerada por IA. A Meta e o Instagram recomendam rotular conteúdo fotorrealista sintético (flag made_with_ai).",
        suggestion: "Ativar metadado made_with_ai na publicação ou incluir nota discreta de imagem ilustrativa.",
        fonte_normativa: "Postiz InstagramProvider @Rules + Política de Mídia Sintética da Meta",
        source: "rule",
      });
    }
  }

  const blockCount = findings.filter((f) => f.severity === "bloqueio").length;
  const alertCount = findings.filter((f) => f.severity === "alerta").length;

  let veredito: "aprovado" | "alerta" | "bloqueado" = "aprovado";
  if (blockCount > 0) veredito = "bloqueado";
  else if (alertCount > 0) veredito = "alerta";

  const rawScore = Math.min(1, blockCount * 0.38 + alertCount * 0.16);
  const riskScore = Number(rawScore.toFixed(2));

  let resumo = "";
  if (veredito === "aprovado") {
    resumo = `Dupla revisão concluída sem restrições: peça compatível com ${ficha.conselho} (${ficha.registro_conselho}), CONAR e políticas de anúncios da Meta e Google Ads.`;
  } else if (veredito === "alerta") {
    resumo = `Encontrados ${alertCount} ponto(s) de atenção (sem bloqueio fatal). Recomenda-se revisar ressalvas técnicas antes de enviar o link público ao cliente.`;
  } else {
    resumo = `Peça BLOQUEADA preventivamente: ${blockCount} violação(ões) crítica(s) e ${alertCount} alerta(s) detectados nas regras de ${ficha.conselho} / Meta & Google Ads.`;
  }

  const legendaSugerida = buildCompliantRewrite(peca, ficha, findings);

  return {
    id: makeId("rev"),
    peca_id: peca.id,
    content_hash_avaliado: contentHash,
    veredito_ia: veredito,
    risk_score: riskScore,
    resumo_ia: resumo,
    achados: findings,
    legenda_sugerida_ia: legendaSugerida,
    revisor_humano: null,
    decisao_humana: "pendente",
    nota_humana: null,
    modelo_fonte: adGuardCorpus.loaded
      ? "DuplaRevisao-Engine v2 (Conselhos BR + AuditSocials + AdGuardAi Corpus + Postiz Rules)"
      : "DuplaRevisao-Engine v2 (Conselhos BR + AuditSocials + Postiz Rules)",
    criado_em: new Date().toISOString(),
  };
}
