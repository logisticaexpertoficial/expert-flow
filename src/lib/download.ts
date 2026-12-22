export function baixarJSON(nomeArquivo: string, conteudo: unknown) {
  const blob = new Blob([typeof conteudo === "string" ? conteudo : JSON.stringify(conteudo, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nomeArquivo;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
