/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      screens: { sm: "641px" },
      // Escala tipográfica: micro (11 px) é o piso de legibilidade da interface.
      fontSize: {
        micro: ["11px", { lineHeight: "1rem" }],
        cartao: ["13px", { lineHeight: "1.25" }],
        destaque: ["15px", { lineHeight: "1.375" }],
      },
      // Tokens de cor semânticos (auditoria #7): economia = verde, aumento = vermelho. Valores AA sobre branco.
      colors: {
        economia: { DEFAULT: "#047857", escuro: "#065f46", fundo: "#ecfdf5", borda: "#a7f3d0" },
        aumento: { DEFAULT: "#b91c1c", fundo: "#fef2f2" },
      },
      // Raios: controle/cartão = md (6), contêiner = lg (8), modal = xl (12), chip = full.
      borderRadius: { controle: "0.375rem", cartao: "0.5rem" },
    },
  },
  plugins: [],
};
