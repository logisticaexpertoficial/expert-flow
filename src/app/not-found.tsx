import type { Metadata } from "next";
import Link from "next/link";
import { foco } from "@/lib/foco";

export const metadata: Metadata = { title: "Página não encontrada — Expert Flow" };

export default function NaoEncontrada() {
  return (
    <main className="mx-auto max-w-xl space-y-5 px-6 py-16 text-gray-900">
      <h1 className="text-xl font-semibold">Página não encontrada</h1>
      <p>O endereço pode estar incompleto ou a página pode ter mudado de lugar. Os dados salvos neste navegador continuam intactos.</p>
      <div className="flex flex-wrap items-center gap-4">
        <Link href="/app" prefetch={false} className={`inline-flex min-h-11 items-center rounded-md bg-blue-600 px-3 py-2 text-white hover:bg-blue-700 ${foco}`}>Abrir ferramenta</Link>
        <Link href="/" className={`inline-flex min-h-11 items-center rounded-md underline ${foco}`}>Ir para a página inicial</Link>
      </div>
    </main>
  );
}
