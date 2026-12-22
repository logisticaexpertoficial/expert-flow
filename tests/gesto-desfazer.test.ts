import { test } from "node:test";
import assert from "node:assert/strict";
import { comGesto, historicoVazio, registrar, desfazer, type Entrada } from "../src/lib/historico.ts";

// Um arrasto inteiro (do pressionar ao soltar) é UM passo do Desfazer, mesmo com pausas > 800 ms no meio.
const sel = { clienteId: "c", fluxoId: "f", cenario: "atual" as const };
const e = (v: number): Entrada<number> => ({ valor: v, selecao: sel });

test("gesto: pausas longas no meio do arrasto continuam sendo um só passo", () => {
  const estado = { n: 0 };
  let h = historicoVazio<number>();
  const mover = (anterior: number, agora: number, dragging: boolean) => {
    const op = comGesto({ chave: "arrastar" }, [{ type: "position", dragging }], estado);
    h = registrar(h, e(anterior), { agora, chave: op.chave });
  };
  mover(0, 1000, true);
  mover(1, 3500, true); // pausa de 2,5 s segurando o mouse
  mover(2, 6000, false); // soltou
  assert.equal(h.passado.length, 1);
  assert.equal(desfazer(h, e(3))!.entrada.valor, 0);
});

test("gesto: dois arrastos seguidos (soltou e pegou de novo) são dois passos", () => {
  const estado = { n: 0 };
  let h = historicoVazio<number>();
  const mover = (anterior: number, agora: number, dragging: boolean) => {
    const op = comGesto({ chave: "arrastar" }, [{ type: "position", dragging }], estado);
    h = registrar(h, e(anterior), { agora, chave: op.chave });
  };
  mover(0, 1000, true);
  mover(1, 1100, false);
  mover(2, 1200, true);
  mover(3, 1300, false);
  assert.equal(h.passado.length, 2);
});

test("teclado: dragging false consecutivos agrupam por 800 ms, sem misturar mouse", () => {
  const estado = { n: 0, arrastando: false };
  let h = historicoVazio<number>();
  const mover = (anterior: number, agora: number, dragging: boolean) => {
    const op = comGesto({ chave: "arrastar" }, [{ type: "position", dragging }], estado);
    h = registrar(h, e(anterior), { agora, chave: op.chave });
  };
  mover(0, 1000, false);
  mover(1, 1700, false);
  assert.equal(h.passado.length, 1);
  assert.equal(desfazer(h, e(2))!.entrada.valor, 0);
  mover(2, 2601, false);
  assert.equal(h.passado.length, 2);
  mover(3, 2700, true);
  mover(4, 5000, false);
  assert.equal(h.passado.length, 3);
  mover(5, 5100, false);
  assert.equal(h.passado.length, 4);
});
