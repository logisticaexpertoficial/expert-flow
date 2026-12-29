import type { Metadata } from "next";
import Link from "next/link";
import { foco } from "@/lib/foco";
import { T } from "@/components/IdiomaProvider";

export const metadata: Metadata = { title: "Página não encontrada — Expert Flow" };

export default function NaoEncontrada() {
  return (
    <main className="mx-auto max-w-xl space-y-5 px-6 py-16 text-gray-900">
      <h1 className="text-xl font-semibold"><T k="naoEncontrada.titulo" /></h1>
      <p><T k="naoEncontrada.texto" /></p>
      <div className="flex flex-wrap items-center gap-4">
        <Link href="/app" prefetch={false} className={`inline-flex min-h-11 items-center rounded-md bg-blue-600 px-3 py-2 text-white hover:bg-blue-700 ${foco}`}><T k="naoEncontrada.abrir" /></Link>
        <Link href="/" className={`inline-flex min-h-11 items-center rounded-md underline ${foco}`}><T k="naoEncontrada.inicio" /></Link>
      </div>
    </main>
  );
}
