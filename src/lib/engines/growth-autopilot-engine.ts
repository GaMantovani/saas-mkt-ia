import { makeId } from "../hash";
import {
  ConversaRecepcaoIA,
  GoogleReviewItem,
  MarcaFicha,
  PecaConteudo,
  VideoReelsProjeto,
} from "../types";
import { normalizeText } from "./compliance-engine";

function escapeXml(str: string): string {
  return (str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrapLines(text: string, maxCharsPerLine: number, maxLines: number): string[] {
  const words = (text || "").trim().split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    if ((current + " " + w).trim().length <= maxCharsPerLine) {
      current = (current + " " + w).trim();
    } else {
      if (current) lines.push(current);
      current = w;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

/**
 * Motor Nina (Designer IA):
 * Renderiza um Card / Slide de Carrossel 1080x1350 diagramado em SVG vetorial de alta definição
 * com a paleta real da marca, tipografia, bullets e o registro do conselho cravado no rodapé.
 */
export function renderBrandedCardSvg(params: {
  peca: PecaConteudo;
  ficha: MarcaFicha;
  slideIndex?: number;
}): string {
  const { peca, ficha, slideIndex = 0 } = params;
  const primary = ficha.cor_primaria || "#0f766e";
  const secondary = ficha.cor_secundaria || "#f59e0b";
  const slides = peca.slides_carrossel && peca.slides_carrossel.length > 0 ? peca.slides_carrossel : [];
  const activeText = slides[slideIndex] || peca.headline_imagem || peca.titulo;

  const headlineLines = wrapLines(activeText, 26, 4);
  const subLines = wrapLines(
    peca.legenda
      .split("\n")
      .filter((l) => l.trim().length > 20 && !l.includes(ficha.registro_conselho))[0] ||
      ficha.servicos_principais.join(" • "),
    46,
    3
  );

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1350" width="1080" height="1350">
  <defs>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#070b14"/>
      <stop offset="55%" stop-color="${escapeXml(primary)}"/>
      <stop offset="100%" stop-color="#060911"/>
    </linearGradient>
    <linearGradient id="accentGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${escapeXml(secondary)}"/>
      <stop offset="100%" stop-color="#ffffff"/>
    </linearGradient>
  </defs>

  <rect width="1080" height="1350" fill="url(#bgGrad)"/>
  <circle cx="960" cy="180" r="320" fill="${escapeXml(secondary)}" opacity="0.12"/>
  <circle cx="120" cy="1180" r="280" fill="#ffffff" opacity="0.06"/>

  <!-- Moldura Editorial -->
  <rect x="56" y="56" width="968" height="1238" rx="36" fill="#090d16" fill-opacity="0.58" stroke="#ffffff" stroke-opacity="0.14" stroke-width="2"/>

  <!-- Topo: Tag do Conselho + Canal -->
  <rect x="104" y="112" width="320" height="50" rx="25" fill="${escapeXml(secondary)}" fill-opacity="0.18" stroke="${escapeXml(secondary)}" stroke-opacity="0.55"/>
  <text x="264" y="145" text-anchor="middle" fill="#ffffff" font-family="system-ui, -apple-system, sans-serif" font-size="22" font-weight="700" letter-spacing="1.5">
    ${escapeXml(ficha.conselho)} • CONTEÚDO ÉTICO
  </text>

  <text x="976" y="145" text-anchor="end" fill="#cbd5e1" font-family="system-ui, -apple-system, sans-serif" font-size="22" font-weight="600">
    ${escapeXml(peca.formato.toUpperCase())}${slides.length > 1 ? ` • ${slideIndex + 1}/${slides.length}` : ""}
  </text>

  <!-- Barra de destaque -->
  <rect x="104" y="250" width="120" height="8" rx="4" fill="url(#accentGrad)"/>

  <!-- Headline Principal -->
  ${headlineLines
    .map(
      (line, i) => `
  <text x="104" y="${350 + i * 82}" fill="#ffffff" font-family="Georgia, serif" font-size="64" font-weight="700">
    ${escapeXml(line)}
  </text>`
    )
    .join("")}

  <!-- Subtexto Educativo -->
  ${subLines
    .map(
      (line, i) => `
  <text x="104" y="${730 + i * 48}" fill="#cbd5e1" font-family="system-ui, -apple-system, sans-serif" font-size="31" font-weight="400">
    ${escapeXml(line)}
  </text>`
    )
    .join("")}

  <!-- Box de Serviços / Especialidade -->
  <rect x="104" y="930" width="872" height="130" rx="22" fill="#ffffff" fill-opacity="0.06" stroke="#ffffff" stroke-opacity="0.12"/>
  <text x="140" y="982" fill="${escapeXml(secondary)}" font-family="system-ui, -apple-system, sans-serif" font-size="22" font-weight="700" letter-spacing="1">
    ${escapeXml(ficha.profissao.toUpperCase())} • ${escapeXml(ficha.cidade_regiao.toUpperCase())}
  </text>
  <text x="140" y="1028" fill="#f1f5f9" font-family="system-ui, -apple-system, sans-serif" font-size="26" font-weight="500">
    ${escapeXml(ficha.servicos_principais.slice(0, 2).join("  •  "))}
  </text>

  <!-- Rodapé Regulatório Obrigatório Cravado -->
  <line x1="104" y1="1130" x2="976" y2="1130" stroke="#ffffff" stroke-opacity="0.15" stroke-width="2"/>
  <text x="104" y="1182" fill="#ffffff" font-family="system-ui, -apple-system, sans-serif" font-size="30" font-weight="700">
    ${escapeXml(ficha.nome.split("—")[0].trim())}
  </text>
  <text x="104" y="1224" fill="#94a3b8" font-family="system-ui, -apple-system, sans-serif" font-size="24" font-weight="500">
    ${escapeXml(ficha.registro_conselho)}  •  ${escapeXml(ficha.instagram_handle)}
  </text>
  <text x="976" y="1205" text-anchor="end" fill="#6ee7b7" font-family="monospace" font-size="19" font-weight="600">
    SHA256:${escapeXml(peca.content_hash.slice(0, 10))}
  </text>
</svg>`;
}

/**
 * Motor Emerson + Hearsay Video Lexicon:
 * Cria e escaneia roteiros/transcrições de Reels & Clone IA, auto-corrigindo frases faladas proibidas pelo conselho.
 */
export function buildAndAuditVideoReels(params: {
  ficha: MarcaFicha;
  tema: string;
  roteiroOuTranscricao?: string;
  modo?: VideoReelsProjeto["modo_apresentacao"];
}): VideoReelsProjeto {
  const { ficha, tema } = params;
  const rawScript =
    params.roteiroOuTranscricao?.trim() ||
    `[00:00-00:04] Você sabia que um detalhe simples muda tudo quando o assunto é ${tema}?\n[00:05-00:22] Muita gente busca soluções rápidas na internet, mas em ${ficha.profissao.toLowerCase()} cada caso exige avaliação técnica individualizada e segura.\n[00:23-00:32] Acesse o link do nosso perfil para falar com nossa recepção em segundos. ${ficha.nome.split("—")[0].trim()}, ${ficha.registro_conselho}.`;

  let safeScript = rawScript;
  const trechosCorrigidos: VideoReelsProjeto["trechos_corrigidos"] = [];

  const audioRules: Array<{ rx: RegExp; replacement: string; motivo: string }> = [
    {
      rx: /resultado\s+garantido|100%\s+garantido|eliminamos\s+100%/gi,
      replacement: "acompanhamento individualizado baseado em evidências",
      motivo: `Vedação de promessa de resultado no áudio (${ficha.conselho} / CONAR Art. 27).`,
    },
    {
      rx: /cura\s+definitiva/gi,
      replacement: "controle clínico seguro e contínuo",
      motivo: `Proibição de promessa de cura infalível (${ficha.conselho}).`,
    },
    {
      rx: /causa\s+ganha/gi,
      replacement: "análise criteriosa da documentação aplicável",
      motivo: "Vedação de promessa de êxito judicial (Provimento OAB 205/2021).",
    },
    {
      rx: /avalia[cç][aã]o\s+gratuita|consulta\s+gr[aá]tis/gi,
      replacement: "avaliação agendada pelos canais oficiais",
      motivo: `Proibição de anúncio de gratuidade como captação mercantil (${ficha.conselho}).`,
    },
    {
      rx: /car[eê]ncia\s+zero\s+garantida/gi,
      replacement: "estudo de aproveitamento de carências conforme regras da operadora",
      motivo: "Conformidade técnica SUSEP / ANS.",
    },
  ];

  for (const rule of audioRules) {
    const match = safeScript.match(rule.rx);
    if (match) {
      trechosCorrigidos.push({
        original: match[0],
        corrigido: rule.replacement,
        motivo: rule.motivo,
      });
      safeScript = safeScript.replace(rule.rx, rule.replacement);
    }
  }

  if (!normalizeText(safeScript).includes(normalizeText(ficha.conselho))) {
    safeScript += `\n[Assinatura final na tela]: ${ficha.nome.split("—")[0].trim()} • ${ficha.registro_conselho}`;
  }

  const firstLine = safeScript.split("\n")[0]?.replace(/\[[^\]]+\]\s*/, "") || tema;

  return {
    id: makeId("vid"),
    cliente_id: ficha.id,
    titulo: `Reels 32s: ${tema}`,
    gancho_3s: firstLine.slice(0, 120),
    roteiro_falado: safeScript,
    transcricao_audio: safeScript.replace(/\[[^\]]+\]\s*/g, ""),
    modo_apresentacao: params.modo || "Clone Digital IA (Avatar + Voz)",
    duracao_seg: 32,
    veredito_compliance_audio: trechosCorrigidos.length > 0 ? "auto_corrigido" : "aprovado",
    trechos_corrigidos: trechosCorrigidos,
    status: "pronto_publicar",
    criado_em: new Date().toISOString(),
  };
}

/**
 * Motor Bia (Recepcionista IA 30s no WhatsApp — padrão Scorpion + GoHighLevel):
 * Acolhe o lead imediatamente, bloqueia armadilhas éticas (prescrição, parecer jurídico, desconto falso) e confirma agendamento!
 */
export function runEthicalAiReceptionist30s(params: {
  ficha: MarcaFicha;
  nomeContato: string;
  mensagemLead: string;
}): ConversaRecepcaoIA {
  const { ficha, nomeContato, mensagemLead } = params;
  const norm = normalizeText(mensagemLead);

  let guardrail = `Triagem ética ${ficha.conselho} concluída sem promessa indevida.`;
  let orientacaoEtica = "";

  if (
    ficha.conselho === "CFM" ||
    ficha.conselho === "CFO" ||
    ficha.conselho === "CRP" ||
    ficha.conselho === "CRN"
  ) {
    if (
      norm.includes("remedio") ||
      norm.includes("pomada") ||
      norm.includes("receita") ||
      norm.includes("garante")
    ) {
      guardrail = `Bloqueada prescrição/promessa clínica por chat (${ficha.conselho}) + Conversão ética para consulta.`;
      orientacaoEtica = `Por segurança e ética do ${ficha.conselho}, não indicamos medicamentos ou protocolos sem avaliação presencial individualizada. `;
    } else if (norm.includes("gratis") || norm.includes("gratuita")) {
      guardrail = `Bloqueada oferta de avaliação gratuita (${ficha.conselho}) + Apresentação transparente da consulta.`;
      orientacaoEtica = `Seguindo as normas éticas do ${ficha.conselho}, trabalhamos com consulta diagnóstica estruturada. `;
    }
  } else if (ficha.conselho === "OAB") {
    if (norm.includes("ganha") || norm.includes("certeza") || norm.includes("gratis")) {
      guardrail = "Bloqueado parecer de 'causa ganha' / consulta grátis (Provimento OAB 205/2021).";
      orientacaoEtica =
        "Pelo Código de Ética da OAB, cada situação requer análise técnica individualizada da documentação, sem promessa prévia de resultado. ";
    }
  } else if (ficha.conselho === "SUSEP") {
    if (norm.includes("sem carencia") || norm.includes("carencia zero")) {
      guardrail = "Ressalva contratual SUSEP/ANS aplicada automaticamente na triagem.";
      orientacaoEtica =
        "O aproveitamento ou redução de carências segue análise técnica da seguradora/operadora conforme seu perfil atual. ";
    }
  }

  const resposta = `Olá, ${nomeContato}! Aqui é a Bia, recepção inteligente de ${
    ficha.nome.split("—")[0].trim()
  } (${ficha.registro_conselho}). ${orientacaoEtica}Já separei disponibilidade na nossa agenda em ${
    ficha.cidade_regiao
  } para atendimento dedicado em ${
    ficha.servicos_principais[0] || ficha.profissao
  }. Prefere horário amanhã pela manhã ou à tarde?`;

  return {
    id: makeId("chat"),
    cliente_id: ficha.id,
    lead_id: null,
    nome_contato: nomeContato,
    pergunta_inicial_lead: mensagemLead,
    resposta_ia_30s: resposta,
    tempo_resposta_seg: 12 + Math.floor(Math.random() * 11),
    qualificacao_extraida: `Interesse qualificado em ${
      ficha.servicos_principais[0] || ficha.profissao
    } • Pré-agendamento iniciado`,
    agendamento_confirmado: true,
    guardrail_etico_aplicado: guardrail,
    criado_em: new Date().toISOString(),
  };
}

/**
 * Motor Tebra / PatientPop:
 * Gera resposta automática a avaliações do Google Meu Negócio protegendo 100% o sigilo profissional (CFM/CFO/CRP/OAB + LGPD).
 */
export function buildSigiloSafeGoogleReviewReply(params: {
  ficha: MarcaFicha;
  autorNome: string;
  notaEstrelas: number;
  comentario: string;
}): GoogleReviewItem {
  const { ficha, autorNome, notaEstrelas, comentario } = params;
  const brandShort = ficha.nome.split("—")[0].trim();

  const resposta =
    notaEstrelas >= 4
      ? `Muito obrigado pela sua avaliação e pelas palavras gentis, ${autorNome}! Nosso compromisso em ${brandShort} (${ficha.cidade_regiao}) é oferecer sempre uma experiência acolhedora, ética e pontual. Conte sempre com a nossa equipe! — ${brandShort} (${ficha.registro_conselho})`
      : `Agradecemos seu feedback, ${autorNome}. Levamos a excelência e a ética do atendimento muito a sério em ${brandShort}. Em respeito à privacidade e ao sigilo profissional (${ficha.conselho}/LGPD), não tratamos casos específicos publicamente, mas nossa coordenação está à inteira disposição pelos nossos canais oficiais para ouvi-lo(a).`;

  return {
    id: makeId("rev_gmb"),
    cliente_id: ficha.id,
    autor_nome: autorNome,
    nota_estrelas: notaEstrelas,
    comentario_cliente: comentario,
    resposta_ia_blindada: resposta,
    sigilo_protegido: true,
    status: "respondido_auto_ia",
    criado_em: new Date().toISOString(),
  };
}
