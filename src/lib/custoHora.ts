/** Retorna null para entradas inválidas. Zero de salário/encargos é permitido. */
export function calcularCustoHora(salario: number | null, encargos: number | null, horas: number | null): number | null {
  if (salario === null || encargos === null || horas === null ||
      !Number.isFinite(salario) || !Number.isFinite(encargos) || !Number.isFinite(horas) ||
      salario < 0 || encargos < 0 || horas <= 0) return null;
  const custo = salario * (1 + encargos / 100) / horas;
  return Number.isFinite(custo) ? custo : null;
}
