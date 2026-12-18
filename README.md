# AutopilotAgency IA — Agência de Marketing 100% Autônoma em Formato de SaaS (Zero-Touch)

Plataforma SaaS completa, acessível e **100% automatizada ("Zero-Touch Autopilot")** para profissionais liberais, clínicas, escritórios e pequenos negócios (`CFM`, `CFO`, `OAB`, `SUSEP`, `CRP`, `CRN`, `CRC` e varejo/serviços locais).

Nenhum humano precisa operar: **7 Especialistas de IA** escaneiam o site em 60 segundos, extraem a identidade visual, publicam o Mini-Site oficial com `Schema.org` (para ser recomendado pelo ChatGPT e Google AI), diagramam Cards e Carrosséis vetoriais com o registro do conselho no rodapé, roteirizam e auditam o áudio de Reels/Clone IA, auto-corrigem qualquer infração ética/publicitária, lançam e otimizam campanhas de Meta Ads e Google Ads dentro do teto diário do cliente, atendem leads em menos de 30 segundos no WhatsApp, respondem avaliações 5★ no Google Maps protegendo o sigilo profissional e reativam clientes inativos a custo zero de mídia.

---

## O Que Esta Plataforma Entrega (União dos 8 Repositórios Open-Source + Benchmark Global)

| Módulo Autônomo | Inspiração Global & Upstream | Rota / Motor no Projeto |
| :--- | :--- | :--- |
| **1. Vitrine SaaS & Simulador por Profissão** | CRIA / Blaze.ai / Plai.io | `/landing` (`src/app/landing/page.tsx`) — Planos R$ 197 / R$ 397 / R$ 697 |
| **2. Onboarding Zero-Touch 60s + Brand Kit** | `C1-opencmo` + Blaze.ai | `/api/onboarding` (`onboarding-cmo-engine.ts`) |
| **3. Mini-Site Oficial + GEO/AEO (`Schema.org`)** | Plai.io + Tebra + Averi.ai | `/site/[slug]` (`src/app/site/[slug]/page.tsx`) |
| **4. Designer IA de Cards Vetoriais 1080x1350** | CRIA (*Nina*) + `A1/A2-postiz` | `/api/card-render/[pecaId]` (`growth-autopilot-engine.ts`) |
| **5. Estúdio Reels, Clone IA & Scanner de Áudio** | CRIA (*Emerson*) + Hearsay Systems | `buildAndAuditVideoReels()` (`/api/autopilot` `gerar_reels`) |
| **6. Auto-Cura Ética + Cofre de Defesa SHA-256** | `D1-auditsocials` + `D2-adguard-ai` + Denim | `/certificado/[pecaId]` + `compliance-engine.ts` |
| **7. Radar de Campanhas Relâmpago 1-Clique** | FMG Suite + Snappy Kraken | `launchFlashTrendCampaign()` (`/api/autopilot` `pauta_relampago`) |
| **8. Gestor Autônomo Meta/Google Ads + Firewall LGPD** | `B1-agentic-ads-studio` + Plai + Freshpaint | `ads-guardrail-engine.ts` (`auto_executado_ia` + `prop1_hmac`) |
| **9. Recepcionista IA 30s no WhatsApp** | Scorpion (`RevenueMAX`) + GoHighLevel | `runEthicalAiReceptionist30s()` (integrada ao `/site/[slug]`) |
| **10. Máquina Google Maps 5★ s/ Quebra de Sigilo** | Tebra (PatientPop) + SocialClimb | `buildSigiloSafeGoogleReviewReply()` |
| **11. Motor de Recall & Renovação Custo Zero** | SocialClimb + Weave | `triggerRecallWaveAutopilot()` |
| **12. Portal Mobile WhatsApp (Janela Opt-Out)** | `A3-trypost` + `A4-mixpost` | `/aprovar/[token]` (`src/app/aprovar/[token]/page.tsx`) |

---

## Como Rodar Localmente

> **Vai integrar este repositório com um backend Supabase / Edge Functions / Meta & Google Ads / Asaas já existente?** Leia o passo a passo direto em **[`GUIA_INTEGRACAO_PRODUCAO.md`](./GUIA_INTEGRACAO_PRODUCAO.md)**.

```bash
export PATH="$HOME/.nvm/versions/node/v22.23.4/bin:$PATH"
npm install
npm run dev
```

### Rotas Vivas para Testar:
- **Cockpit Zero-Touch (7 Abas + Ciclo Autônomo 360°):** `http://localhost:3040`
- **Vitrine Comercial SaaS (Planos R$ 197 / R$ 397 / R$ 697):** `http://localhost:3040/landing`
- **Mini-Site Automático c/ Recepção IA 30s:** `http://localhost:3040/site/dra-helena-dermato` ou `http://localhost:3040/site/sorriso-prime-odonto`
- **Card Vetorial Diagramado ao Vivo:** `http://localhost:3040/api/card-render/peca_helena_01`
- **Certificado de Defesa Ética SHA-256 (PDF):** `http://localhost:3040/certificado/peca_helena_01`
- **Portal Mobile WhatsApp do Cliente:** `http://localhost:3040/aprovar/dra-helena-whatsapp-auto`
