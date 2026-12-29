import type { Metadata } from "next";
import "@fontsource-variable/inter/index.css";
import "./globals.css";
import { DialogoProvider } from "@/components/Dialogo";
import PularParaConteudo from "@/components/PularParaConteudo";
import { IdiomaProvider } from "@/components/IdiomaProvider";

export const metadata: Metadata = {
  title: "Expert Flow",
  description: "Desenhe processos, calcule custos e compare o cenário Atual com o Proposto. Nasceu na logística e funciona para qualquer processo com pessoas, sistemas e custos.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="bg-gray-50 text-gray-900">
        <IdiomaProvider>
          <PularParaConteudo />
          <DialogoProvider>{children}</DialogoProvider>
        </IdiomaProvider>
      </body>
    </html>
  );
}
