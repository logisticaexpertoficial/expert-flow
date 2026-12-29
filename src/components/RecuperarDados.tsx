"use client";
import { useEffect, useState } from "react";
import { baixarJSON } from "@/lib/download";
import { separarClientesIntegro } from "@/lib/migracao";
import { CHAVE_QUARENTENA, gravarRegistro, lerDadosBrutos, revisaoDe, lerRegistro, pedirArmazenamentoPersistente } from "@/lib/storage";
import { useBlueprint } from "@/lib/store";
import { useI18n } from "./IdiomaProvider";

export default function RecuperarDados() {
  const { t } = useI18n();
  const [erro, setErro] = useState("");
  const executar = async (recuperar: boolean) => {
    try {
      const bruto = await lerDadosBrutos();
      if (!recuperar) { baixarJSON("dados-brutos.json", typeof bruto === "string" ? bruto : JSON.stringify(bruto)); return; }
      const r = separarClientesIntegro(bruto);
      const anteriores = await lerRegistro(CHAVE_QUARENTENA);
      const entradas = Array.isArray(anteriores) ? anteriores : anteriores === undefined ? [] : [anteriores];
      if (!await gravarRegistro(CHAVE_QUARENTENA, [...entradas, { data: new Date().toISOString(), invalidos: r.invalidos }])) throw new Error(t("recuperar.falhaQuarentena"));
      const cliente = r.dados.clientes[0];
      // Só memória: o original permanece intacto até uma nova edição explícita do usuário.
      useBlueprint.setState({ dados: r.dados, revisaoBanco: revisaoDe(bruto), recuperacaoSemEdicao: true, carregamento: "ok", erroCarregamento: null, origem: "v03", clienteId: cliente?.id ?? null, fluxoId: cliente?.fluxos[0]?.id ?? null });
      void pedirArmazenamentoPersistente().then((persistencia) => useBlueprint.setState({ persistencia }));
    } catch (e) { setErro(e instanceof Error ? e.message : String(e)); }
  };
  return <div className="space-y-3 text-sm">
    <p>{t("recuperar.intro")}</p>
    <button className="block underline" onClick={() => void executar(false)}>{t("recuperar.baixar")}</button>
    <button className="block underline" onClick={() => void executar(true)}>{t("recuperar.abrirIntegro")}</button>
    {erro && <p role="alert">{erro}</p>}
  </div>;
}
export function ExportarQuarentena() {
  const { t } = useI18n();
  const [existe, setExiste] = useState(false);
  const [erro, setErro] = useState("");
  const exportar = async () => {
    setErro("");
    try { baixarJSON("quarentena.json", await lerRegistro(CHAVE_QUARENTENA)); }
    catch { setErro(t("recuperar.falhaExportar")); }
  };
  useEffect(() => { void lerRegistro(CHAVE_QUARENTENA).then((v) => setExiste(v !== undefined)).catch(() => {}); }, []);
  return existe ? <><button className="text-xs underline" onClick={() => void exportar()}>{t("recuperar.exportar")}</button>{erro && <p role="alert">{erro}</p>}</> : null;
}
