// crypto.randomUUID só existe em contexto seguro (https/localhost); acessando pelo IP da rede
// local ele não está disponível, então usamos um gerador simples.
export function novoId(prefixo = ""): string {
  const aleatorio = Math.random().toString(36).slice(2, 10);
  return `${prefixo}${Date.now().toString(36)}${aleatorio}`;
}

export function agoraISO(): string {
  return new Date().toISOString();
}
