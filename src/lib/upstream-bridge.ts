import fs from "node:fs";
import path from "node:path";

export interface UpstreamProjectInfo {
  id: string;
  pillar: "A" | "B" | "C" | "D";
  pillarLabel: string;
  folderName: string;
  repoUrl: string;
  commitSha: string;
  license: string;
  techStack: string;
  integratedModules: string[];
  existsOnDisk: boolean;
  fileCount: number;
}

const UPSTREAM_META: Record<
  string,
  {
    pillar: "A" | "B" | "C" | "D";
    pillarLabel: string;
    license: string;
    techStack: string;
    integratedModules: string[];
  }
> = {
  "A1-postiz-app": {
    pillar: "A",
    pillarLabel: "Social & Agendamento Agêntico",
    license: "AGPL-3.0 (Referência/Provedores)",
    techStack: "Next.js + NestJS + Prisma + Temporal",
    integratedModules: [
      "Validação Instagram Business / Carrossel (máx. 20 mídias, alt text 1000 chars)",
      "Flag regulatória made_with_ai para transparência de mídia gerada por IA",
      "Regras de provedores Google Meu Negócio (GMB), LinkedIn, Threads e TikTok",
    ],
  },
  "A2-postiz-cheap": {
    pillar: "A",
    pillarLabel: "Social & Agendamento Agêntico",
    license: "MIT",
    techStack: "Next.js + React 19 + Prisma",
    integratedModules: [
      "PLATFORMS_CONFIG (limites de caracteres e tipos de mídia de 8 redes)",
      "Calendário editorial semanal + AI Post Writer",
      "Pipeline de status de agendamento e publicação automática",
    ],
  },
  "A3-trypost": {
    pillar: "A",
    pillarLabel: "Social & Agendamento Agêntico",
    license: "AGPL-3.0 (Referência/Workflow)",
    techStack: "Laravel + React + MCP Server",
    integratedModules: [
      "Fluxo de aprovação em 2 etapas (Revisão Interna -> Aprovação Cliente)",
      "Arquitetura de fila agêntica para lotes semanais",
    ],
  },
  "A4-mixpost": {
    pillar: "A",
    pillarLabel: "Social & Agendamento Agêntico",
    license: "AGPL-3.0 (Referência/Calendário)",
    techStack: "Laravel + Vue 3 + Tailwind",
    integratedModules: [
      "Organização modular de contas sociais e tags por campanha/editoria",
    ],
  },
  "B1-agentic-ads-studio": {
    pillar: "B",
    pillarLabel: "Tráfego Pago & Guardrails Humanos",
    license: "MIT",
    techStack: "React 19 + FastAPI + PostgreSQL",
    integratedModules: [
      "ProposalTokenService (assinatura HMAC-SHA256 prop1_<ts>_<mac> com TTL 10 min)",
      "AutoModePolicy (Kill-Switch global, teto de orçamento, trava diária e horário operacional)",
      "Ad Remix Engine (DECONSTRUCTION_PROMPT + RECONSTRUCTION_PROMPT lidos do upstream)",
      "Cofre OAuth multi-conta (Meta Ads, Google Ads, TikTok Ads)",
    ],
  },
  "C1-opencmo": {
    pillar: "C",
    pillarLabel: "Onboarding 2 Min & Multi-Agente CMO",
    license: "Open Source / BYOK",
    techStack: "Python 3.11 + React 19 + Crawl4AI",
    integratedModules: [
      "Scanner de Onboarding por URL em 2 minutos (extração de marca, nicho e conselho)",
      "Brand Kit Overlay (_render_brand_overlay com tom de voz, valores e palavras proibidas)",
      "Perfis de Revisão Editorial (audience, pain, promise, proof, anti_ai_tone)",
    ],
  },
  "D1-auditsocials-compliance": {
    pillar: "D",
    pillarLabel: "Compliance Multi-Plataforma & Conselhos",
    license: "MIT",
    techStack: "TypeScript + Zod + MCP SDK",
    integratedModules: [
      "Contrato estruturado Finding[] (pattern, sector, severity, confidence, matchedText, issue, suggestion)",
      "Matriz pré-publicação para 8 plataformas (Meta, Google Ads, TikTok, LinkedIn, YouTube, X, Snapchat, Pinterest)",
    ],
  },
  "D2-adguard-ai": {
    pillar: "D",
    pillarLabel: "Compliance Multi-Plataforma & Conselhos",
    license: "Open Source",
    techStack: "FastAPI + Node.js + Supabase + RAG Embeddings",
    integratedModules: [
      "Corpus real de políticas publicitárias (fastServer/policy.txt carregado ao vivo)",
      "Cálculo de risk_score (0.0 a 1.0) + veredito administrativo (approved/rejected)",
    ],
  },
};

function getUpstreamRoot(): string {
  return path.join(process.cwd(), "upstream");
}

function countFilesQuick(dirPath: string, maxDepth = 3, depth = 0): number {
  if (depth > maxDepth || !fs.existsSync(dirPath)) return 0;
  let total = 0;
  try {
    const entries = fs.readdirSync(dirPath, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name === "node_modules" || entry.name === ".git") continue;
      if (entry.isFile()) {
        total += 1;
      } else if (entry.isDirectory()) {
        total += countFilesQuick(path.join(dirPath, entry.name), maxDepth, depth + 1);
      }
    }
  } catch {
    return total;
  }
  return total;
}

let cachedProjects: UpstreamProjectInfo[] | null = null;

export function getUpstreamProjects(): UpstreamProjectInfo[] {
  if (cachedProjects) return cachedProjects;
  const root = getUpstreamRoot();
  const manifestPath = path.join(root, "MANIFEST.txt");
  const manifestMap = new Map<string, { url: string; sha: string }>();

  if (fs.existsSync(manifestPath)) {
    const lines = fs.readFileSync(manifestPath, "utf-8").split("\n").filter(Boolean);
    for (const line of lines) {
      const [folder, url, sha] = line.split("|");
      if (folder) {
        manifestMap.set(folder.trim(), {
          url: (url || "").trim(),
          sha: (sha || "").trim(),
        });
      }
    }
  }

  const results: UpstreamProjectInfo[] = Object.entries(UPSTREAM_META).map(([folderName, meta]) => {
    const fullPath = path.join(root, folderName);
    const existsOnDisk = fs.existsSync(fullPath);
    const manifest = manifestMap.get(folderName);
    return {
      id: folderName,
      pillar: meta.pillar,
      pillarLabel: meta.pillarLabel,
      folderName,
      repoUrl: manifest?.url || "",
      commitSha: manifest?.sha ? manifest.sha.slice(0, 10) : "local",
      license: meta.license,
      techStack: meta.techStack,
      integratedModules: meta.integratedModules,
      existsOnDisk,
      fileCount: existsOnDisk ? countFilesQuick(fullPath, 4) : 0,
    };
  });

  cachedProjects = results;
  return results;
}

/**
 * Carrega dinamicamente o corpus de políticas do D2-AdGuardAi (upstream/D2-adguard-ai/fastServer/policy.txt)
 */
export function loadAdGuardPolicyCorpusSnippet(): { loaded: boolean; totalChars: number; excerpt: string } {
  const policyPath = path.join(getUpstreamRoot(), "D2-adguard-ai", "fastServer", "policy.txt");
  try {
    if (fs.existsSync(policyPath)) {
      const content = fs.readFileSync(policyPath, "utf-8");
      return {
        loaded: true,
        totalChars: content.length,
        excerpt: content.slice(0, 1500),
      };
    }
  } catch {
    // fallback gracioso
  }
  return {
    loaded: false,
    totalChars: 0,
    excerpt: "Prohibited: misleading medical claims, discriminatory insurance/health targeting, deceptive CTAs.",
  };
}

/**
 * Carrega dinamicamente os templates de prompt do Ad Remix Engine do B1-Agentic-Ads-Studio
 */
export function loadAgenticAdsRemixPrompts(): {
  loadedFromUpstream: boolean;
  deconstructionPrompt: string;
  reconstructionPrompt: string;
} {
  const promptPath = path.join(
    getUpstreamRoot(),
    "B1-agentic-ads-studio",
    "backend",
    "app",
    "prompts",
    "ad_remix_prompts.py"
  );
  try {
    if (fs.existsSync(promptPath)) {
      const pySource = fs.readFileSync(promptPath, "utf-8");
      const deconMatch = pySource.match(/DECONSTRUCTION_PROMPT\s*=\s*"""([\s\S]*?)"""/);
      const reconMatch = pySource.match(/RECONSTRUCTION_PROMPT\s*=\s*"""([\s\S]*?)"""/);
      return {
        loadedFromUpstream: true,
        deconstructionPrompt: deconMatch?.[1]?.trim() || "",
        reconstructionPrompt: reconMatch?.[1]?.trim() || "",
      };
    }
  } catch {
    // fallback
  }
  return {
    loadedFromUpstream: false,
    deconstructionPrompt: "Extract structural blueprint: layout_framework, narrative_arc, text_hierarchy, triggers.",
    reconstructionPrompt: "Populate proven blueprint with regulated brand data and compliance disclaimers.",
  };
}

/**
 * Configuração unificada de canais sociais (fundindo A2-postiz-cheap PLATFORMS_CONFIG + A1-postiz-app Instagram/GMB rules)
 */
export const SOCIAL_PLATFORMS_REGISTRY: Record<
  string,
  {
    key: string;
    name: string;
    charLimit: number;
    maxCarouselItems: number;
    requiresMedia: boolean;
    requiresAiDisclosure: boolean;
  }
> = {
  instagram: {
    key: "instagram",
    name: "Instagram Business",
    charLimit: 2200,
    maxCarouselItems: 20,
    requiresMedia: true,
    requiresAiDisclosure: true,
  },
  facebook: {
    key: "facebook",
    name: "Facebook Page",
    charLimit: 63206,
    maxCarouselItems: 10,
    requiresMedia: false,
    requiresAiDisclosure: true,
  },
  linkedin: {
    key: "linkedin",
    name: "LinkedIn",
    charLimit: 3000,
    maxCarouselItems: 9,
    requiresMedia: false,
    requiresAiDisclosure: false,
  },
  gmb: {
    key: "gmb",
    name: "Google Meu Negócio",
    charLimit: 1500,
    maxCarouselItems: 10,
    requiresMedia: false,
    requiresAiDisclosure: false,
  },
  tiktok: {
    key: "tiktok",
    name: "TikTok Business",
    charLimit: 2200,
    maxCarouselItems: 35,
    requiresMedia: true,
    requiresAiDisclosure: true,
  },
  youtube: {
    key: "youtube",
    name: "YouTube Shorts",
    charLimit: 5000,
    maxCarouselItems: 1,
    requiresMedia: true,
    requiresAiDisclosure: true,
  },
};

/**
 * Renderiza o Brand Overlay no padrão exato do C1-OpenCMO (brand_kit.py -> _render_brand_overlay)
 */
export function renderOpenCmoBrandOverlay(ficha: {
  nome: string;
  profissao: string;
  conselho: string;
  registro_conselho: string;
  tom_voz: string;
  publico_alvo: string;
  valores_centrais: string;
  termos_proibidos: string[];
  avisos_obrigatorios: string[];
}): string {
  const parts = [
    `## Brand Overlay — ${ficha.nome} (${ficha.profissao})`,
    "- Prioridade máxima: verdade factual, normas éticas do conselho e políticas de anúncios (Meta/Google).",
    `- Conselho & Registro Obrigatório: ${ficha.conselho} — ${ficha.registro_conselho}`,
  ];
  if (ficha.tom_voz) parts.push(`- Tom de Voz: ${ficha.tom_voz}`);
  if (ficha.publico_alvo) parts.push(`- Público-Alvo: ${ficha.publico_alvo}`);
  if (ficha.valores_centrais) parts.push(`- Valores Centrais: ${ficha.valores_centrais}`);
  if (ficha.termos_proibidos.length > 0) {
    parts.push(`- Termos Estritamente Proibidos: ${ficha.termos_proibidos.join(", ")}`);
  }
  if (ficha.avisos_obrigatorios.length > 0) {
    parts.push(`- Avisos/Disclaimers Obrigatórios: ${ficha.avisos_obrigatorios.join(" | ")}`);
  }
  return parts.join("\n");
}
