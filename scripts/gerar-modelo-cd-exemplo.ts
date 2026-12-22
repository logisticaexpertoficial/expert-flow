// Gera o mesmo backup anônimo para o teste e para importação local.
// Uso: node scripts/gerar-modelo-cd-exemplo.ts
import { writeFileSync } from "node:fs";
import { gerarBackup, lerBackup } from "../src/lib/backup.ts";
import { criarClienteDeModelo } from "../src/lib/modelos.ts";

const backup = gerarBackup([criarClienteDeModelo("cd-exemplo")], "cliente");
const texto = JSON.stringify(backup, null, 2) + "\n";
const r = lerBackup(texto);
if (!r.ok) {
  console.error(r.erros.join("\n"));
  process.exit(1);
}

for (const caminho of ["tests/fixtures/modelo-cd-exemplo.json", "seeds/modelo-cd-exemplo.json"]) {
  writeFileSync(caminho, texto);
  console.log(`OK: ${r.valor[0].fluxos.length} fluxo gravado em ${caminho}`);
}
