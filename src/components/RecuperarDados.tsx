"use client";
import { useEffect, useState } from "react";
import { baixarJSON } from "@/lib/download";
import { separarClientesIntegro } from "@/lib/migracao";
import { CHAVE_QUARENTENA, gravarRegistro, lerDadosBrutos, revisaoDe, lerRegistro, pedirArmazenamentoPersistente } from "@/lib/storage";
import { useBlueprint } from "@/lib/store";

export default function RecuperarDados() {
  const [erro, setErro] = useState("");
  const executar = async (recuperar: boolean) => {
    try {
      const bruto = await lerDadosBrutos();
      if (!recuperar) { baixarJSON("dados-brutos.json", typeof bruto === "string" ? bruto : JSON.stringify(bruto)); return; }
      const r = separarClientesIntegro(bruto);
      const anteriores = await lerRegistro(CHAVE_QUARENTENA);
      const entradas = Array.isArray(anteriores) ? anteriores : anteriores === undefined ? [] : [anteriores];
      if (!await gravarRegistro(CHAVE_QUARENTENA, [...entradas, { data: new Date().toISOString(), invalidos: r.invalidos }])) throw new Error("Não foi possível gravar a quarentena. Nada foi aberto.");
      const cliente = r.dados.clientes[0];
      // Só memória: o original permanece intacto até uma nova edição explícita do usuário.
      useBlueprint.setState({ dados: r.dados, revisaoBanco: revisaoDe(bruto), recuperacaoSemEdicao: true, carregamento: "ok", erroCarregamento: null, origem: "v03", clienteId: cliente?.id ?? null, fluxoId: cliente?.fluxos[0]?.id ?? null });
      void pedirArmazenamentoPersistente().then((persistencia) => useBlueprint.setState({ persistencia }));
    } catch (e) { setErro(e instanceof Error ? e.message : String(e)); }
  };
  return <div className="space-y-3 text-sm">
    <p>O registro original permanece intacto até você editar e salvar novos dados. Clientes inválidos ficam em quarentena exportável.</p>
    <button className="block underline" onClick={() => void executar(false)}>Baixar dados brutos (.json)</button>
    <button className="block underline" onClick={() => void executar(true)}>Abrir só o que está íntegro</button>
    {erro && <p role="alert">{erro}</p>}
  </div>;
}
export function ExportarQuarentena() {
  const [existe, setExiste] = useState(false);
  const [erro, setErro] = useState("");
  const exportar = async () => {
    setErro("");
    try { baixarJSON("quarentena.json", await lerRegistro(CHAVE_QUARENTENA)); }
    catch { setErro("Não foi possível exportar a quarentena. Tente novamente."); }
  };
  useEffect(() => { void lerRegistro(CHAVE_QUARENTENA).then((v) => setExiste(v !== undefined)).catch(() => {}); }, []);
  return existe ? <><button className="text-xs underline" onClick={() => void exportar()}>Exportar quarentena</button>{erro && <p role="alert">{erro}</p>}</> : null;
}
