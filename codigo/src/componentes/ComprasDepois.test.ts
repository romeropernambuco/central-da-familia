import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { ContextoApp, type Ctx } from '../app/contexto'
import { futuro, type FuturoEntrada } from '../lib/futuro'
import { rumoDoCenario } from '../lib/rumo2029'
import { Linha2028 } from './Linha2028'
import { RumoHero } from './RumoA2029'

const entrada = (mes: string, valor = 9_000_000): FuturoEntrada => ({
  hoje: '2026-12-23',
  saldo_caixa: 360_000_000,
  aplicacoes: [],
  recebimentos: [],
  compromissos: [],
  dividas: [],
  desvios: [],
  desejos: [
    {
      id: 'carro',
      dono: 'Teste',
      valor,
      mes,
      volta_de: 'nada',
      volta: 0,
      volta_mes: null,
      antecipado: null,
      volta_certa: false,
      situacao: 'pensando',
    },
  ],
  imoveis: [],
  parametros: {
    mes_base: '2026-12',
    virada: '2029-01',
    gasto_2029_hoje: 1_300_000,
    renda_certa_2029: 0,
    margem: '0.10',
    taxa_real_trabalho: '0.04',
    taxa_bruta_ano: { 2026: '0.12', 2027: '0.11', 2028: '0.10' },
    ipca_ano: { 2026: '0.04', 2027: '0.04', 2028: '0.04' },
    aliq_proj: '0.225',
    piso_meses: 6,
    teto_mes: 1_000_000,
    mes_reajuste: 1,
  },
})
const desenhar = (no: ReactElement, oculto: boolean) =>
  renderToStaticMarkup(createElement(ContextoApp.Provider, { value: { oculto } as Ctx }, no))
const telas = {
  Rumo: (e: FuturoEntrada) => createElement(RumoHero, { calculo: rumoDoCenario(e, futuro(e), {}, false), abrir() {} }),
  'linha até 2028': (e: FuturoEntrada) => createElement(Linha2028, { saida: futuro(e), entrada: e }),
}

it.each(Object.entries(telas))('%s: conta a compra de 2029 já descontada, e o olho fechado esconde', (_, tela) => {
  const e = entrada('2029-05')
  const texto = desenhar(tela(e), false).replace(/<[^>]+>/g, '')
  expect(texto).toMatch(/Já descontamos R\$\s*90\.000 de compras marcadas para 2029 ou depois\./)
  const fechado = desenhar(tela(e), true)
  expect(fechado).not.toMatch(/descontamos|90\.000/)
})

it.each(Object.entries(telas))('%s: sem compra de 2029 em diante, a frase não aparece', (_, tela) => {
  expect(desenhar(tela(entrada('2028-06')), false)).not.toContain('descontamos')
})
