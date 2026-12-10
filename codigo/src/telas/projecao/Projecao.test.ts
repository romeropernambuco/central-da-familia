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
const plano = { previsto_entra: 10000, previsto_sai: 8000 }
const projecao = lerProjecaoCrua({
  gerado_em: '2026-12-09T11:00:00Z',
  taxa_mes: 0,
  linha_de_base: [0, 1, 2, 3].map(ordem => ({ ordem, fica: 3000 * (ordem + 1) })),
  entregas: [
    { ordem: 0, valor: 2500, origem: 'Caixa' },
    { ordem: 1, valor: 1500, origem: 'Caixa' },
  ],
  justificativas: [{ texto: 'Juros maiores', efeito: -2000, origem: 'retrato do Caixa' }],
  meses: [
    {
      ordem: 0,
      rotulo: 'out/2026',
      ...plano,
      previsto_fica: 2000,
      realizado_entra: 10000,
      realizado_sai: 8000,
      lancamentos: 20,
    },
    {
      ordem: 1,
      rotulo: 'nov/2026',
      ...plano,
      previsto_fica: 4000,
      realizado_entra: 9876.54,
      realizado_sai: 9000,
      aberto_sai: 300,
      linhas_abertas: 2,
      lancamentos: 12,
      fora_do_previsto: [{ tipo: 'saida', descricao: segredo, valor: 1500, data: '2026-11-12' }],
      diferentes: [{ tipo: 'saida', descricao: 'Mercado ' + segredo, previsto: 1000, realizado: 1200 }],
    },
    { ordem: 2, rotulo: 'dez/2026', ...plano, previsto_fica: 6000 },
    { ordem: 3, rotulo: 'jan/2027', ...plano, previsto_fica: 8000 },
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
  it('de cima para baixo: fim do plano nesse ritmo, gráfico, família, até agora, por quê, detalhe e fonte', () => {
    const t = texto(painel(), false)
    // nov fugiu 1.423,46 do plano (sobra esperada 576,54 contra 2.000); sem rendimento, jan/27 fica 8.000 - 1.423,46
    expect(t).toContain('Em jan/2027, nesse ritmo R$ 6.576,54')
    expect(t).toContain('45,2% abaixo do planejado no início')
    expect(t).toContain('Planejado no início: R$ 12.000')
    expect(t).toContain('De out/26 a jan/27')
    const ordem = ['nesse ritmo', 'De out/26', 'Para a família', 'Até agora', 'Por que jan/2027 está abaixo']
    const posicoes = ordem.map(trecho => t.indexOf(trecho))
    expect(posicoes.every(p => p >= 0)).toBe(true)
    expect([...posicoes].sort((a, b) => a - b)).toEqual(posicoes)
    expect(t.indexOf('Detalhe mês a mês')).toBeGreaterThan(posicoes[4])
    expect(t).toContain('Atualizado em 09/12/2026 às 08:00')
    expect(t).toContain('Fonte: Caixa da Família')
    expect(t).toContain('Sair do Caixa')
    expect(t).not.toContain('Estamos dentro da projeção')
  })

  it('para a família: entregue × previsto no início; meses sem entrega dizem o previsto e o fim do mês', () => {
    const t = texto(painel(), false)
    expect(t).toContain('out/2026 Entregue R$ 2.500 previsto no início R$ 3.000 17% abaixo')
    expect(t).toContain('nov/2026 Entregue R$ 1.500 previsto no início R$ 3.000 50% abaixo')
    expect(t).toContain('dez/2026 Ainda nada previsto: R$ 2.000 fim do mês, entrando o previsto: R$ 4.576,54')
  })

  it('até agora e por quê: deveríamos ter × temos, fora do previsto e as justificativas com total', () => {
    const t = texto(painel(), false)
    expect(t).toContain('Até agora (nov/2026) Deveríamos ter R$ 6.000 Temos R$ 2.576,54 57,1% a menos')
    expect(t).toContain('Gastamos R$ 1.700 fora do previsto')
    expect(t).toContain('Saiu do previsto depois de 07/12 (' + segredo + ', Mercado ' + segredo + '...)')
    expect(t).toContain('Juros maiores retrato do Caixa − R$ 2.000')
    expect(t).toContain('Arredondamento diferença das contas − R$ 2.000')
    expect(t).toContain('Total − R$ 5.423,46')
  })

  it('detalhe mês a mês continua lá, com previsto × realizado, % e em aberto', () => {
    const t = texto(painel(), false)
    expect(t).toContain('Realizado R$ 9.876,54')
    expect(t).toContain('13% acima')
    expect(t).toContain('Em aberto: 2 linhas, entra R$ 0, sai R$ 300')
    expect(t).toContain('Saiu diferente do plano (1)')
    expect(t).toContain('R$ 1.000 → R$ 1.200')
    expect(t).not.toMatch(/passou/)
  })

  it('olho fechado: nenhum valor em reais, sinal, descrição nem gráfico aparece', () => {
    const t = texto(painel(), true)
    expect(t).not.toMatch(/R\$ ?\d/)
    expect(t).not.toMatch(/9\.876|876,54|6\.576|1\.500|1\.200|−/)
    expect(t).not.toContain(segredo)
    expect(t).toContain('R$ •••')
    expect(t).toContain('Gráfico escondido com o olho fechado')
    expect(t).not.toContain('Juros maiores')
    expect(t).toContain('Saiu do previsto depois de 07/12')
    expect(t).toContain('45,2% abaixo do planejado no início')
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
