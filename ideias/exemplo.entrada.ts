// Base comum dos protótipos: família INVENTADA + a conta oficial de 2029 do app (motor real).
// Vira ideias/motor.js (global Central). Nada aqui é dado da família real.
import { futuro, type FuturoEntrada } from '../codigo/src/lib/futuro'
import { numerosRumo2029 } from '../codigo/src/lib/rumo2029'

const imovel = (id: string, apelido: string, aluguel_bruto: number, custos_mes: number) => ({
  id,
  dono: 'ana',
  apelido,
  valor: 80_000_000,
  uso: 'aluga' as const,
  aluguel_bruto,
  custos_mes,
  vacancia: '0',
  tem_contrato: true,
  contrato_ate: '2030-12',
  venda_valor: null,
  venda_mes: null,
  venda_contrato: false,
})

/** Família de exemplo, em centavos: Ana e Bruno (casal), Lia (filha), Duda (Assessora da Casa). */
export const familia: FuturoEntrada = {
  hoje: '2026-12-23',
  saldo_caixa: 4_000_000,
  aplicacoes: [
    {
      id: 'reserva',
      titular: 'ana',
      titulares: ['ana'],
      banco: 'Banco Exemplo',
      saldo: 356_000_000,
      isenta: false,
      aplicada_em: '2026-01-10',
      resgate_previsto: null,
      fgc: false,
    },
  ],
  recebimentos: [],
  compromissos: [],
  dividas: [],
  desvios: [],
  desejos: [],
  imoveis: [imovel('a', 'Apartamento Exemplo', 1_000_000, 100_000), imovel('b', 'Sala Exemplo', 650_000, 100_000)],
  parametros: {
    mes_base: '2026-12',
    virada: '2029-01',
    gasto_2029_hoje: 2_300_000,
    renda_certa_2029: 0,
    margem: '0.10',
    taxa_real_trabalho: '0.04',
    taxa_bruta_ano: { 2026: '0.12', 2027: '0.11', 2028: '0.10' },
    ipca_ano: { 2026: '0.04', 2027: '0.04', 2028: '0.04' },
    aliq_proj: '0.225',
    aliq_renda: '0.15',
    aliq_aluguel: '0.275',
    piso_meses: 6,
    teto_mes: 2_300_000,
    mes_reajuste: 1,
  },
}

export const copia = (): FuturoEntrada => JSON.parse(JSON.stringify(familia))

/** Roda a conta oficial. Tudo em centavos de jan/2029. cobre_pct já inclui a margem de segurança. */
export function rumo(e: FuturoEntrada = familia) {
  const saida = futuro(e)
  return { ...numerosRumo2029(saida, e), saida }
}

/** Efeito de uma mudança em 2029: mude(e) altera uma cópia da família.
 *  por_mes > 0 = 2029 melhora esse tanto por mês (centavos). pontos = diferença na cobertura, em pontos. */
export function efeito2029(mude: (e: FuturoEntrada) => void, base: FuturoEntrada = familia) {
  const nova: FuturoEntrada = JSON.parse(JSON.stringify(base))
  mude(nova)
  const antes = rumo(base)
  const depois = rumo(nova)
  return {
    antes: antes.cobre_pct,
    depois: depois.cobre_pct,
    pontos: (depois.cobre_pct ?? 0) - (antes.cobre_pct ?? 0),
    por_mes: antes.falta_sem_margem - depois.falta_sem_margem,
  }
}

/** Atalho: gastar ou economizar uma vez, num mês. valor > 0 = gasto; valor < 0 = economia. */
export const efeitoDeUmaVez = (valor: number, mes: string) =>
  efeito2029(e => {
    if (valor > 0) e.desvios.push({ mes, valor, origem: 'simulação' })
    if (valor < 0)
      e.recebimentos.push({
        id: 'simulação',
        dono: 'ana',
        valor: -valor,
        mes_previsto: mes,
        mes_novo: null,
        certo: true,
        recebido: false,
      })
  })

/** Atalho: gasto por mês que muda agora e continua em 2029. delta > 0 = gasta mais. */
export const efeitoPorMes = (delta: number) =>
  efeito2029(e => {
    e.parametros.teto_mes += delta
    e.parametros.gasto_2029_hoje += delta
  })

export const reais = (centavos: number) => 'R$ ' + Math.round(centavos / 100).toLocaleString('pt-BR')
export const pontos = (v: number) =>
  (v > 0 ? '+' : '') + v.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' pontos'
