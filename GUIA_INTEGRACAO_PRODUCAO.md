# Guia Rápido de Integração com Infraestrutura Existente (Supabase + Edge Functions + Meta/Google Ads + Asaas)

Este documento mapeia exatamente como conectar um backend já em produção (**Supabase Postgres + Deno Edge Functions + Meta Graph API + Google Ads MCC Script + Instagram Graph API + Asaas**) aos **12 motores autônomos** deste repositório, sem quebrar nada do que já roda.

---

## 1. Rodando o Projeto Localmente em 30 Segundos

Requisitos: **Node.js 20+ ou 22+**. Não precisa subir Docker nem configurar `.env` para testar tudo localmente (o projeto cria um banco SQLite local automático em `data/` na primeira execução):

```bash
git clone https://github.com/GaMantovani/saas-mkt-ia.git
cd saas-mkt-ia
cp .env.example .env.local
npm install
npm run dev
```

Abra no navegador:
- **Cockpit Autopilot (7 Abas + Ciclo 360°):** `http://localhost:3040`
- **Vitrine Comercial SaaS (`/landing`):** `http://localhost:3040/landing`
- **Mini-Site Automático do Cliente + Chat IA 30s:** `http://localhost:3040/site/dra-helena-dermato`
- **Card Vetorial Diagramado (`1080x1350`):** `http://localhost:3040/api/card-render/peca_helena_01`
- **Certificado de Defesa Ética SHA-256 (PDF):** `http://localhost:3040/certificado/peca_helena_01`
- **Link Público de Aprovação WhatsApp (sem login):** `http://localhost:3040/aprovar/dra-helena-whatsapp-auto`

Para rodar a suíte de testes ponta a ponta:
```bash
npm test
```

---

## 2. Mapa Direto: Onde Plugar Suas Edge Functions & Tabelas Atuais

Toda a camada de persistência local está concentrada em **um único arquivo** (`src/lib/db.ts`), e toda a inteligência de negócio está isolada em **`src/lib/engines/`**. Isso permite trocar chamadas locais pelas suas Edge Functions / RPCs do Supabase de forma incremental e aditiva:

| O que você já tem rodando hoje | Onde conectar neste projeto | Como os dois se complementam |
| :--- | :--- | :--- |
| **`marca_fichas` + `regras_publicidade` + `revisoes_peca` (Supabase)** | `src/lib/db.ts` + `supabase/migrations/001_regulamkt_unified.sql` | A lógica de **hash SHA-256** (`src/lib/hash.ts` -> `computePieceContentHash`) já invalida automaticamente qualquer aprovação se 1 letra da legenda ou imagem mudar. |
| **Edge Function `revisar-peca` (Claude `tool_choice`)** | `supabase/functions/revisar-peca/index.ts` + `src/lib/engines/compliance-engine.ts` | Combine o motor determinístico rápido (`compliance-engine.ts` + corpus `AdGuardAi`) como pré-filtro instantâneo antes de chamar o Claude com `tool_choice`, economizando tokens e adicionando **Auto-Cura automática** da legenda + título. |
| **`social-receber` & `social-publicar` (Instagram Graph API)** | `src/app/api/pecas/route.ts` (`publishScheduledPecaNow`) | No momento da publicação, passe a URL do card diagramado (`/api/card-render/[pecaId]` convertido em PNG ou `gerar-imagem` Gemini) direto para sua função `social-publicar`. |
| **`gerar-imagem` (Gemini) & `ler-manual-marca` (Claude)** | `src/lib/engines/onboarding-cmo-engine.ts` + `growth-autopilot-engine.ts` | No Onboarding de 60s (`/api/onboarding`), plugue `ler-manual-marca` para preencher `cor_primaria`, `cor_secundaria`, `tom_voz` e `termos_proibidos`, que já alimentam o renderizador de cards e o Mini-Site `/site/[slug]`. |
| **`meta-subir`, `executar-acoes` & Google Ads Script (MCC)** | `src/lib/engines/ads-guardrail-engine.ts` + `src/app/api/ads/route.ts` | Mantém suas travas de orçamento no BM/MCC e adiciona o `ProposalTokenService` (`prop1_<ts>_<hmac>`) + **Auto-Execução dentro do teto diário** + **Ad Remix** apontando o tráfego para a Mini-LP `/site/[slug]` com **Firewall LGPD Saúde**. |
| **Link Público de Aprovação (`security definer` com token)** | `src/app/aprovar/[token]/page.tsx` + RPC `obter_lote_aprovacao_publica` | Página mobile-first pronta para WhatsApp com janela Zero-Touch (mostra apenas peças liberadas com hash íntegro). |
| **Cobrança e Assinaturas (`Asaas`)** | `src/app/landing/page.tsx` (Planos R$ 197 / R$ 397 / R$ 697) | Basta apontar o botão de checkout dos 3 planos da `/landing` para o webhook/link de assinatura do Asaas, liberando `autopilot_ativo = true` após confirmação do pagamento. |

---

## 3. O Que Este Projeto Adiciona de Novo ao Seu Sistema Atual

1. **Modo 100% Autopilot Zero-Touch:** Auto-corrige infrações éticas (sem travar fila humana), auto-agenda e auto-otimiza campanhas dentro do teto diário configurado na ficha do cliente.
2. **Mini-Site Oficial + GEO/AEO (`Schema.org`):** Rota `/site/[slug]` criada automaticamente no onboarding para dobrar conversão de anúncios e fazer o cliente ser recomendado pelo ChatGPT / Google AI.
3. **Cards Vetoriais Diagramados (`1080x1350`):** Renderizador `/api/card-render/[pecaId]` que estampa paleta da marca + registro do conselho (`CRM/RQE`, `CRO`, `OAB`, `SUSEP`, `CRP`, `CRN`) sem risco de erro de grafia em imagem gerada por IA.
4. **Cofre de Defesa Ética (`/certificado/[pecaId]`):** Dossiê imprimível em PDF com hash SHA-256 comprovando auditoria prévia nas normas do conselho.
5. **Scanner de Áudio/Transcrição de Reels:** Corta frases proibidas faladas em vídeo antes da publicação.
6. **Recepcionista IA 30s + Google Meu Negócio 5★ sem Quebra de Sigilo + Recall de Base Inativa:** Fecha o ciclo de conversão e retenção sem depender da secretária do cliente.
7. **Os 8 Repositórios Open-Source Completos em `upstream/`:** Código-fonte integral de `Postiz`, `Postiz-Cheap`, `TryPost`, `Mixpost`, `Agentic Ads Studio`, `OpenCMO`, `AuditSocials` e `AdGuardAi` para consulta ou expansão de conectores OAuth.
