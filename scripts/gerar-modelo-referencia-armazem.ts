// Gera tests/fixtures/modelo-armazem-referencia.json (backup importável do cliente-modelo de referência de armazém).
// Uso: node scripts/gerar-modelo-referencia-armazem.ts
import { writeFileSync } from "node:fs";
import { gerarBackup, lerBackup } from "../src/lib/backup.ts";
import { criarClienteModeloArmazemReferencia } from "../src/lib/modeloArmazemReferencia.ts";

const backup = gerarBackup([criarClienteModeloArmazemReferencia()], "cliente");
const texto = JSON.stringify(backup, null, 2) + "\n";
const r = lerBackup(texto);
if (!r.ok) {
  console.error(r.erros.join("\n"));
  process.exit(1);
}
writeFileSync("tests/fixtures/modelo-armazem-referencia.json", texto);
console.log(`OK: ${r.valor[0].fluxos.length} fluxos gravados em tests/fixtures/modelo-armazem-referencia.json`);
