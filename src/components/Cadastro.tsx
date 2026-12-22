"use client";

import { plural } from "@/lib/formato";

import type { ReactNode } from "react";
import { Plus, Trash2 } from "lucide-react";
import CampoNumero from "./CampoNumero";

type Item = { id: string; nome: string; valor: number };

type Props = {
  titulo: string;
  descricao: ReactNode;
  rotuloValor: string;
  itens: Item[];
  usos: (id: string) => number;
  onAdicionar: () => void;
  onAlterar: (id: string, parcial: { nome?: string; valor?: number }) => void;
  onRemover: (item: Item) => void;
};

/** Tabela simples de nome + valor em R$, usada por Gente (cargos). */
export default function Cadastro({ titulo, descricao, rotuloValor, itens, usos, onAdicionar, onAlterar, onRemover }: Props) {
  return (
    <div className="p-8 max-w-3xl w-full overflow-auto">
      <h2 className="text-lg font-semibold mb-1">{titulo}</h2>
      <div className="text-sm text-gray-600 mb-6">{descricao}</div>
      <table aria-label={titulo} className="w-full text-sm bg-white border rounded-md">
        <thead className="bg-gray-50 text-left text-gray-600">
          <tr>
            <th scope="col" className="px-3 py-2 font-medium">Nome</th>
            <th scope="col" className="px-3 py-2 font-medium w-44">{rotuloValor}</th>
            <th scope="col" className="px-3 py-2 font-medium w-32">Usado em</th>
            <th scope="col" className="w-10"><span className="sr-only">Ações</span></th>
          </tr>
        </thead>
        <tbody>
          {itens.length === 0 && (
            <tr>
              <td colSpan={4} className="px-3 py-4 text-gray-500">
                Nenhum cadastro ainda.
              </td>
            </tr>
          )}
          {itens.map((item) => (
            <tr key={item.id} className="border-t">
              <td className="px-3 py-2">
                <input
                  aria-label="Nome"
                  value={item.nome}
                  onChange={(e) => onAlterar(item.id, { nome: e.target.value })}
                  className="w-full border rounded-md px-2 py-1"
                />
              </td>
              <td className="px-3 py-2">
                <CampoNumero valor={item.valor} onChange={(n) => onAlterar(item.id, { valor: n ?? 0 })} ariaLabel={rotuloValor} />
              </td>
              <td className="px-3 py-2 text-gray-500">{plural(usos(item.id), "atividade", "atividades")}</td>
              <td className="px-3 py-2">
                <button onClick={() => onRemover(item)} className="text-gray-500 hover:text-red-600" title="Excluir" aria-label={`Excluir ${item.nome}`}>
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <button
        onClick={onAdicionar}
        className="mt-4 flex items-center gap-1 bg-blue-600 text-white px-4 py-2 rounded-md text-sm shadow"
      >
        <Plus size={15} /> Adicionar
      </button>
    </div>
  );
}
