import { defineConfig } from "@playwright/test";

// Teste de tela: sobe o build de produção numa porta livre (3001 e 3301 são de outros serviços).
// Usa o Chrome instalado no sistema (channel "chrome"), sem baixar navegadores.
const PORTA = Number(process.env.PORTA_E2E ?? 3457);
if (
  !Number.isInteger(PORTA) ||
  PORTA < 1024 ||
  PORTA > 65535 ||
  [3001, 3301].includes(PORTA)
)
  throw new Error("Escolha uma porta livre permitida para os testes.");

export default defineConfig({
  testDir: "e2e",
  timeout: 180_000,
  expect: { timeout: 10_000 },
  reporter: "list",
  outputDir: ".smoke/playwright",
  use: {
    actionTimeout: 10_000,
    baseURL: `http://localhost:${PORTA}`,
    channel: "chrome",
    viewport: { width: 2200, height: 1100 },
    locale: "pt-BR",
    trace: "retain-on-failure",
  },
  webServer: {
    // Build em pasta própria (.next-e2e), para não interferir no `npm start` que usa .next.
    command: `npx next start -p ${PORTA}`,
    env: { NEXT_DIST_DIR: process.env.NEXT_DIST_DIR ?? ".next-e2e" },
    url: `http://localhost:${PORTA}`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
