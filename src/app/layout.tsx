import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "RegulaMKT AI — Plataforma Unificada de Marketing & Tráfego para Negócios Regulados",
  description:
    "Fusão funcional: Onboarding 2 min (OpenCMO) + Esteira Social (Postiz/TryPost) + Dupla Revisão Conselhos BR & Ads (AuditSocials/AdGuardAi) + Tráfego Pago com Guardrails Humanos (Agentic Ads Studio).",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className="dark">
      <body className="min-h-screen bg-[#090d16] text-slate-100 antialiased selection:bg-emerald-500/30 selection:text-emerald-200">
        {children}
      </body>
    </html>
  );
}
