import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it } from 'vitest'
import { ContextoApp, type Ctx } from '../../app/contexto'
import { esconderValores } from '../../lib/olho'
import { lerProjecaoCrua } from '../../lib/projecao'
import { rotaPermitida } from '../../lib/rotas'
import { menuDoPapel } from '../../componentes/menu'
import { EntrarNoCaixa, PainelProjecao } from './Projecao'

afterEach(() => esconderValores(false))

// Projeção inventada, com um valor e um nome-sentinela para achar vazamento com o olho fechado.
const segredo = 'DescricaoSentinela'
const projecao = lerProjecaoCrua({
  gerado_em: '2026-12-09T11:00:00Z',
  meses: [
    {
      ordem: 0,
      rotulo: 'out/2026',
      previsto_entra: 10000,
      previsto_sai: 8000,
      realizado_entra: 10000,
      realizado_sai: 7900,
      lancamentos: 20,
    },
    {
      ordem: 1,
      rotulo: 'nov/2026',
      previsto_entra: 10000,
      previsto_sai: 8000,
      realizado_entra: 9876.54,
      realizado_sai: 9000,
      aberto_sai: 300,
      linhas_abertas: 2,
      lancamentos: 12,
      fora_do_previsto: [{ tipo: 'saida', descricao: segredo, valor: 1500, data: '2026-11-12' }],
      diferentes: [{ tipo: 'saida', descricao: 'Mercado ' + segredo, previsto: 1000, realizado: 1200 }],
    },
    { ordem: 2, rotulo: 'dez/2026', previsto_entra: 10000, previsto_sai: 8000 },
    { ordem: 3, rotulo: 'jan/2027', previsto_entra: 10000, previsto_sai: 8000 },
  ],
})

function texto(el: ReactElement, oculto: boolean) {
  esconderValores(oculto)
  const html = renderToStaticMarkup(createElement(ContextoApp.Provider, { value: { oculto } as unknown as Ctx }, el))
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/ ([,.])/g, '$1')
}
const painel = () => createElement(PainelProjecao, { projecao, sair() {} })

describe('tela Projeção', () => {
  it('mostra o sinal do último mês com lançamento, os meses à vista e de onde vêm os números', () => {
    const t = texto(painel(), false)
    expect(t).toContain('Pior que a projeção em nov/2026')
    expect(t).toContain('Atualizado em 09/12/2026 às 08:00')
    expect(t).toContain('Fonte: Caixa da Família')
    expect(t).toContain('Sair do Caixa')
    // dez (o mês correndo) aparece; jan fica atrás do "mostrar todos"
    expect(t.indexOf('dez/2026')).toBeLessThan(t.indexOf('nov/2026 '))
    expect(t).not.toContain('jan/2027')
    expect(t).toContain('Mostrar todos (mais 1 mês do plano)')
    expect(t).toContain('Desde out/2026')
  })

  it('traz previsto × realizado, %, em aberto e o que saiu do plano', () => {
    const t = texto(painel(), false)
    expect(t).toContain('Realizado R$ 9.876,54')
    expect(t).toContain('13% acima')
    expect(t).toContain('Em aberto: 2 linhas, entra R$ 0, sai R$ 300')
    expect(t).toContain('Fora do previsto (1)')
    expect(t).toContain(segredo)
    expect(t).toContain('Saiu diferente do plano (1)')
    expect(t).toContain('R$ 1.000 → R$ 1.200')
    expect(t).toContain('20% acima')
  })

  it('olho fechado: nenhum valor em reais nem descrição aparece', () => {
    const t = texto(painel(), true)
    expect(t).not.toMatch(/R\$ ?\d/)
    expect(t).not.toMatch(/9\.876|876,54|1\.500|1\.200/)
    expect(t).not.toContain(segredo)
    expect(t).toContain('R$ •••')
    expect(t).toContain('Pior que a projeção')
  })

  it('sem entrada no Caixa: cartão de entrar com apelido e senha, sem senha à mostra', () => {
    const t = texto(createElement(EntrarNoCaixa, { entrou() {} }), false)
    expect(t).toContain('Os números vêm do Caixa da Família. Entre com o seu acesso do Caixa.')
    expect(t).toContain('Apelido no Caixa')
    expect(t).toContain('Senha do Caixa')
    expect(t).toContain('Entrar')
    expect(t).not.toContain('Entre com o seu acesso do Caixa para ver a projeção')
    expect(
      texto(createElement(EntrarNoCaixa, { aviso: 'Apelido ou senha não conferem.', entrou() {} }), false),
    ).toContain('Apelido ou senha não conferem.')
  })

  it('só o casal abre a Projeção: a pessoa da família e a equipe nem pelo endereço, nem no menu', () => {
    expect(rotaPermitida('projecao', 'casal')).toBe('projecao')
    expect(rotaPermitida('projecao', 'pessoa')).toBe('inicio')
    expect(rotaPermitida('projecao', 'equipe')).toBe('casa')
    expect(menuDoPapel('casal', false).lateral.map(a => a.r)).toContain('projecao')
    expect(menuDoPapel('pessoa', false).lateral.map(a => a.r)).not.toContain('projecao')
    expect(menuDoPapel('equipe', false).lateral.map(a => a.r)).not.toContain('projecao')
  })
})
