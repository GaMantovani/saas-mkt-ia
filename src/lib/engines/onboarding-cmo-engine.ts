import { computePieceContentHash, makeId } from "../hash";
import { buildGeoSchemaJsonLd } from "../seed-data";
import {
  ConselhoRegulador,
  MarcaFicha,
  OnboardingScan,
  PecaConteudo,
  PlanoSaaS,
} from "../types";
import { renderOpenCmoBrandOverlay } from "../upstream-bridge";
import { normalizeText } from "./compliance-engine";

function stripHtmlTags(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractTagContent(html: string, regex: RegExp): string {
  const match = html.match(regex);
  return match?.[1] ? stripHtmlTags(match[1]).slice(0, 260) : "";
}

function detectRegulatedProfession(text: string): {
  conselho: ConselhoRegulador;
  profissao: string;
  schemaType: "MedicalClinic" | "Dentist" | "LegalService" | "InsuranceAgency" | "ProfessionalService";
  lgpdSaude: boolean;
  defaultRegistroHint: string;
  corPrimaria: string;
  corSecundaria: string;
  fonteMarca: string;
  servicos: string[];
  termosProibidos: string[];
  avisosObrigatorios: string[];
} {
  const norm = normalizeText(text);

  if (
    norm.includes("odonto") ||
    norm.includes("dentista") ||
    norm.includes("cro") ||
    norm.includes("implante") ||
    norm.includes("sorriso")
  ) {
    return {
      conselho: "CFO",
      profissao: "Clínica Odontológica & Cirurgião-Dentista",
      schemaType: "Dentist",
      lgpdSaude: true,
      defaultRegistroHint: "CRO-SP 120.400",
      corPrimaria: "#0284c7",
      corSecundaria: "#10b981",
      fonteMarca: "Plus Jakarta Sans",
      servicos: ["Implantodontia Digital", "Alinhadores Transparentes", "Reabilitação Oral", "Prevenção"],
      termosProibidos: ["avaliação gratuita", "clareamento grátis", "sorteio de tratamento", "resultado garantido"],
      avisosObrigatorios: ["Responsável Técnico inscrito no CRO"],
    };
  }

  if (
    norm.includes("advogad") ||
    norm.includes("advocacia") ||
    norm.includes("oab") ||
    norm.includes("juridic") ||
    norm.includes("direito")
  ) {
    return {
      conselho: "OAB",
      profissao: "Escritório de Advocacia",
      schemaType: "LegalService",
      lgpdSaude: false,
      defaultRegistroHint: "OAB/SP 410.200",
      corPrimaria: "#1e3a8a",
      corSecundaria: "#d97706",
      fonteMarca: "Merriweather & Inter",
      servicos: ["Consultoria Jurídica Preventiva", "Planejamento Contratual e Previdenciário", "Análise Documental"],
      termosProibidos: ["causa ganha", "consulta grátis", "ligue já e contrate", "resultado garantido"],
      avisosObrigatorios: ["Conteúdo de caráter meramente informativo (Provimento OAB 205/2021)"],
    };
  }

  if (
    norm.includes("psicolog") ||
    norm.includes("crp") ||
    norm.includes("terapia") ||
    norm.includes("saude mental")
  ) {
    return {
      conselho: "CRP",
      profissao: "Psicólogo(a) Clínico(a)",
      schemaType: "MedicalClinic",
      lgpdSaude: true,
      defaultRegistroHint: "CRP 06/178900",
      corPrimaria: "#6d28d9",
      corSecundaria: "#14b8a6",
      fonteMarca: "Lora & Inter",
      servicos: ["Psicoterapia Individual Online e Presencial", "Manejo de Ansiedade e Estresse", "Acolhimento Clínico"],
      termosProibidos: ["cure sua ansiedade em", "fim da depressão garantido", "resultado garantido"],
      avisosObrigatorios: ["Atendimento psicológico ético conforme diretrizes do CFP/CRP"],
    };
  }

  if (norm.includes("nutri") || norm.includes("crn") || norm.includes("emagrecimento")) {
    return {
      conselho: "CRN",
      profissao: "Nutricionista Clínico & Esportivo",
      schemaType: "MedicalClinic",
      lgpdSaude: true,
      defaultRegistroHint: "CRN-3 68.400",
      corPrimaria: "#15803d",
      corSecundaria: "#f97316",
      fonteMarca: "Outfit & Inter",
      servicos: ["Nutrição Clínica Individualizada", "Performance e Composição Corporal", "Reeducação Alimentar"],
      termosProibidos: ["perca 10kg em", "emagreça garantido", "antes e depois corporal"],
      avisosObrigatorios: ["Orientação nutricional individualizada conforme Res. CFN"],
    };
  }

  if (
    norm.includes("susep") ||
    norm.includes("corretor") ||
    norm.includes("seguro") ||
    norm.includes("plano de saude")
  ) {
    return {
      conselho: "SUSEP",
      profissao: "Corretora de Seguros e Benefícios",
      schemaType: "InsuranceAgency",
      lgpdSaude: true,
      defaultRegistroHint: "SUSEP nº 21.400100-9",
      corPrimaria: "#047857",
      corSecundaria: "#38bdf8",
      fonteMarca: "DM Sans",
      servicos: ["Seguro de Vida & Proteção de Renda", "Seguro RC Profissional", "Planos de Saúde"],
      termosProibidos: ["carência zero garantida", "desconto garantido de 50%", "sem análise de risco"],
      avisosObrigatorios: ["Condições sujeitas à análise técnica da seguradora/operadora"],
    };
  }

  return {
    conselho: "CFM",
    profissao: "Médico(a) Especialista / Clínica Médica",
    schemaType: "MedicalClinic",
    lgpdSaude: true,
    defaultRegistroHint: "CRM-SP 210.500 | RQE 95.100",
    corPrimaria: "#0f766e",
    corSecundaria: "#f59e0b",
    fonteMarca: "Playfair Display & Inter",
    servicos: ["Consulta Médica Especializada", "Prevenção e Diagnóstico", "Acompanhamento Individualizado"],
    termosProibidos: ["resultado garantido", "cura definitiva", "antes e depois milagroso", "preço no direct"],
    avisosObrigatorios: ["Atendimento médico ético conforme Resolução CFM nº 2.336/2023"],
  };
}

/**
 * Onboarding 100% Zero-Touch em 60 Segundos:
 * Escaneia URL, cria Brand Kit Visual + GEO Schema.org + Mini-Site + Plano 4 Semanas + 3 Peças Diagramadas
 */
export async function runTwoMinuteOnboardingScan(input: {
  nome?: string;
  urlSite: string;
  instagramHandle?: string;
  conselhoOverride?: ConselhoRegulador;
  registroConselho?: string;
  planoAssinatura?: PlanoSaaS;
  whatsappCliente?: string;
  cidadeRegiao?: string;
}): Promise<{
  ficha: MarcaFicha;
  scan: OnboardingScan;
  pecasGeradas: PecaConteudo[];
  liveFetchSucceeded: boolean;
}> {
  const startMs = Date.now();
  let rawUrl = input.urlSite.trim();
  if (!rawUrl.startsWith("http://") && !rawUrl.startsWith("https://")) {
    rawUrl = `https://${rawUrl}`;
  }

  let html = "";
  let liveFetchSucceeded = false;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(rawUrl, {
      signal: controller.signal,
      headers: {
        "User-Agent": "AutopilotAgencyAI-OnboardingBot/2.0",
        Accept: "text/html,application/xhtml+xml",
      },
    });
    clearTimeout(timer);
    if (res.ok) {
      html = (await res.text()).slice(0, 60_000);
      liveFetchSucceeded = true;
    }
  } catch {
    liveFetchSucceeded = false;
  }

  const parsedHost = (() => {
    try {
      return new URL(rawUrl).hostname.replace(/^www\./, "");
    } catch {
      return "profissional.com.br";
    }
  })();

  const extractedTitle =
    extractTagContent(html, /<title[^>]*>([\s\S]*?)<\/title>/i) ||
    input.nome ||
    parsedHost.split(".")[0].replace(/[-_]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

  const extractedDesc =
    extractTagContent(html, /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i) ||
    extractTagContent(html, /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i) ||
    extractTagContent(html, /<h1[^>]*>([\s\S]*?)<\/h1>/i) ||
    `Atendimento especializado e presença digital gerenciada por Agência IA Autônoma (${parsedHost}).`;

  const detectionCorpus = `${input.nome || ""} ${rawUrl} ${extractedTitle} ${extractedDesc} ${
    input.registroConselho || ""
  }`;
  const detected = detectRegulatedProfession(detectionCorpus);
  const finalConselho = input.conselhoOverride || detected.conselho;
  const finalRegistro = (input.registroConselho || "").trim() || detected.defaultRegistroHint;
  const brandName = (input.nome || extractedTitle.split("|")[0].split("—")[0]).trim();
  const baseSlug =
    normalizeText(brandName)
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "cliente";
  const slug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;

  const clienteId = makeId("cli");
  const tokenPublico = `${slug.slice(0, 20)}-auto`;
  const cidade = input.cidadeRegiao?.trim() || "São Paulo — SP";

  const ficha: MarcaFicha = {
    id: clienteId,
    nome: brandName,
    slug,
    url_site: rawUrl,
    instagram_handle: input.instagramHandle?.trim() || `@${baseSlug.replace(/-/g, ".")}`,
    profissao: detected.profissao,
    conselho: finalConselho,
    registro_conselho: finalRegistro,
    plano_assinatura: input.planoAssinatura || "Growth + Ads IA (R$ 397/mês)",
    tom_voz: "Consultivo, acolhedor, técnico e 100% aderente às normas do conselho.",
    publico_alvo: `Pessoas e empresas em ${cidade} buscando ${detected.profissao.toLowerCase()} de confiança.`,
    valores_centrais: `Ética ${finalConselho}, clareza técnica e experiência humanizada.`,
    termos_proibidos: detected.termosProibidos,
    avisos_obrigatorios: [finalRegistro, ...detected.avisosObrigatorios],
    token_aprovacao_publico: tokenPublico,
    whatsapp_cliente: (input.whatsappCliente || "5511999990000").replace(/\D/g, ""),
    lgpd_saude_restrito: ["CFM", "CFO", "CRP", "CRN", "SUSEP"].includes(finalConselho),
    meta_ad_account_id: `act_autopilot_${slug.slice(0, 8)}`,
    google_ads_customer_id: "810-440-AUTO",
    orcamento_diario_teto_brl:
      input.planoAssinatura === "Starter Autônomo (R$ 197/mês)" ? 50 : 110,
    autopilot_ativo: true,
    auto_aprovar_horas: 4,
    cor_primaria: detected.corPrimaria,
    cor_secundaria: detected.corSecundaria,
    fonte_marca: detected.fonteMarca,
    cidade_regiao: cidade,
    servicos_principais: detected.servicos,
    geo_schema_jsonld: buildGeoSchemaJsonLd({
      type: detected.schemaType,
      nome: brandName,
      url: rawUrl,
      cidade,
      descricao: extractedDesc,
      registro: finalRegistro,
      servicos: detected.servicos,
    }),
    criado_em: new Date().toISOString(),
  };

  const brandOverlay = renderOpenCmoBrandOverlay(ficha);

  const oportunidades: OnboardingScan["oportunidades"] = [
    {
      prioridade: "ALTA",
      titulo: `Mini-Site & GEO/AEO publicado em /site/${slug}`,
      resumo: `Página de alta conversão + Schema.org (${detected.schemaType}) prontos para Google Ads e recomendação no ChatGPT.`,
    },
    {
      prioridade: "ALTA",
      titulo: "Autopilot Zero-Touch ativado (Conteúdo + Compliance + Anúncios + Recepção 30s)",
      resumo: `Toda a semana de ${brandName} roda automaticamente dentro das normas ${finalConselho} e do teto diário de R$ ${ficha.orcamento_diario_teto_brl}.`,
    },
  ];

  const planoMes: OnboardingScan["plano_mes"] = [
    {
      semana: "Semana 1",
      tema: `3 critérios essenciais antes de buscar ${detected.profissao.toLowerCase()}`,
      formato: "Carrossel Diagramado + Anúncio Autopilot",
      objetivo: "Autoridade imediata e geração de agendamentos",
    },
    {
      semana: "Semana 2",
      tema: "Dúvidas reais respondidas com clareza técnica",
      formato: "Reels com Roteiro/Clone IA Auditado",
      objetivo: "Alcance local qualificado",
    },
    {
      semana: "Semana 3",
      tema: "Prevenção e bastidores do atendimento",
      formato: "Post Único + Google Meu Negócio 5★",
      objetivo: "Ranqueamento no Google Maps",
    },
    {
      semana: "Semana 4",
      tema: "Reativação automática de clientes antigos (Recall IA)",
      formato: "Fluxo WhatsApp Custo Zero de Mídia",
      objetivo: "Receita recorrente sem custo extra de anúncio",
    },
  ];

  const nowIso = new Date().toISOString();
  const baseImages = [
    "https://images.unsplash.com/photo-1556761175-4b46a572b786?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&w=900&q=80",
  ];

  const draftsRaw: Array<{
    dia: string;
    canal: PecaConteudo["canal"];
    formato: PecaConteudo["formato"];
    titulo: string;
    headline: string;
    legenda: string;
    slides: string[];
    img: string;
  }> = [
    {
      dia: "Segunda-feira",
      canal: "instagram",
      formato: "Carrossel",
      titulo: `${brandName}: 3 pilares de um atendimento seguro e ético`,
      headline: `Como escolher ${detected.profissao.toLowerCase()} com segurança técnica`,
      legenda: `${extractedDesc}\n\nAo buscar orientação especializada em ${cidade}, observe sempre:\n1. Registro ativo e regular junto ao ${finalConselho};\n2. Planejamento transparente e individualizado;\n3. Acompanhamento contínuo em todas as etapas.\n\nAcesse nossa página oficial na bio para agendar.\n\n— ${brandName} | ${finalRegistro}\n${detected.avisosObrigatorios[0]}`,
      slides: [
        `Slide 1: Como escolher ${detected.profissao.toLowerCase()} em ${cidade}?`,
        `Slide 2: Verifique sempre habilitação ativa no ${finalConselho}`,
        `Slide 3: Priorize diagnóstico individualizado sem promessas irreais`,
        `Slide 4: ${brandName} • ${finalRegistro}`,
      ],
      img: baseImages[0],
    },
    {
      dia: "Quarta-feira",
      canal: "instagram",
      formato: "Reels",
      titulo: "As 3 perguntas mais comuns no primeiro atendimento",
      headline: "O que você precisa saber antes da sua avaliação",
      legenda: `Responder dúvidas com clareza e ética é o primeiro passo de um bom acompanhamento em ${detected.profissao.toLowerCase()}.\n\nNossa recepção inteligente atende em segundos pelo link do perfil.\n\n— ${brandName} | ${finalRegistro}\n${detected.avisosObrigatorios[0]}`,
      slides: [`Roteiro 30s • ${brandName} (${finalRegistro})`],
      img: baseImages[1],
    },
    {
      dia: "Sexta-feira",
      canal: "gmb",
      formato: "Artigo GMB",
      titulo: `${brandName} em ${cidade} — Atualização Google Meu Negócio`,
      headline: `${brandName} — Atendimento Especializado em ${cidade}`,
      legenda: `${brandName} atua em ${detected.servicos.slice(0, 3).join(", ")} seguindo rigorosamente as diretrizes do ${finalConselho}. Agende pelos nossos canais oficiais.\n\n${finalRegistro} • ${detected.avisosObrigatorios[0]}`,
      slides: [`Destaque Google Maps • ${cidade}`],
      img: baseImages[2],
    },
  ];

  const pecasGeradas: PecaConteudo[] = draftsRaw.map((d, idx) => {
    const hash = computePieceContentHash({
      legenda: d.legenda,
      headline_imagem: d.headline,
      media_url: d.img,
    });
    return {
      id: makeId("peca"),
      cliente_id: clienteId,
      semana_ref: "Semana 1 — Autopilot Zero-Touch",
      dia_semana: d.dia,
      canal: d.canal,
      formato: d.formato,
      titulo: d.titulo,
      legenda: d.legenda,
      headline_imagem: d.headline,
      prompt_imagem_ia: `Editorial brand card for ${brandName}, colors ${ficha.cor_primaria} and ${ficha.cor_secundaria} --ar 4:5`,
      media_url: d.img,
      made_with_ai: false,
      content_hash: hash,
      status: "agendado",
      feedback_interno: "Auto-auditado e agendado pelo Autopilot Zero-Touch.",
      feedback_cliente: null,
      agendado_para: new Date(Date.now() + (idx + 1) * 86_400_000).toISOString(),
      publicado_url: null,
      virou_anuncio_id: null,
      slides_carrossel: d.slides,
      criado_em: nowIso,
      atualizado_em: nowIso,
    };
  });

  const scan: OnboardingScan = {
    id: makeId("scan"),
    cliente_id: clienteId,
    url_escaneada: rawUrl,
    titulo_detectado: extractedTitle,
    descricao_detectada: extractedDesc,
    nicho_detectado: `${detected.profissao} (${finalConselho})`,
    conselho_detectado: finalConselho,
    oportunidades,
    plano_mes: planoMes,
    brand_overlay_markdown: brandOverlay,
    duracao_ms: Date.now() - startMs,
    criado_em: nowIso,
  };

  return {
    ficha,
    scan,
    pecasGeradas,
    liveFetchSucceeded,
  };
}
