// "Tudo que rende": o que conta para 2029, o que está fora até voltar, o extra e o que falta informar.
// Não recomenda investimento nenhum: só mostra o que a família já tem. Só para o casal, com o olho aberto.
import type { ReactNode } from 'react'
import { reais } from '../lib/formato'
import type { DadosDaCarteira } from './useSugestaoCarteira'

const cheio = (v: number) => reais(Math.round(v))
const FALTA = 'Falta informar'

function Item({ nome, valor, nota }: { nome: string; valor: ReactNode; nota?: ReactNode }) {
  return (
    <li>
      <p className="carteira-linha">
        <span>{nome}</span>
        <b>{valor}</b>
      </p>
      {nota && <p className="sub">{nota}</p>}
    </li>
  )
}

function Grupo({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="carteira-grupo">
      <h3>{titulo}</h3>
      <ul>{children}</ul>
    </div>
  )
}

export function TudoQueRende({ d }: { d: DadosDaCarteira }) {
  const { rumo } = d.plano
  const { fora } = d
  return (
    <section className="card carteira-parte" aria-labelledby="carteiraRende">
      <h2 id="carteiraRende">Tudo que rende</h2>
      {rumo ? (
        <div>
          <p className="carteira-forte">
            {rumo.cobre === null
              ? 'Falta informar quanto vocês precisam por mês em 2029.'
              : `Em 2029, isso cobre ${Math.floor(rumo.cobre)}% do que vocês precisam.`}
          </p>
          <p className="sub">
            {cheio(rumo.renda)} por mês, de {cheio(rumo.gasto)}
            {rumo.margem ? ` mais ${cheio(rumo.margem)} de folga` : ''}. Estimativa.
          </p>
        </div>
      ) : (
        <p>{d.plano.buscando ? 'Calculando 2029…' : 'A conta de 2029 não pôde ser feita agora.'}</p>
      )}
      <Grupo titulo="Conta para 2029">
        <Item
          nome="Aplicações"
          valor={d.aplicado > 0 ? reais(d.aplicado) : FALTA}
          nota={
            d.aplicado > 0 &&
            `A reserva de emergência está aqui dentro.${rumo ? ` Em 2029, dá ${cheio(rumo.dasAplicacoes)} por mês.` : ''}`
          }
        />
        {rumo?.alugueis.map(a => (
          <Item
            key={a.id}
            nome={`Aluguel: ${a.apelido}`}
            valor={`${cheio(a.liquido)} por mês`}
            nota={
              a.conta
                ? `Já sem custos e imposto. O aluguel cheio é ${cheio(a.bruto)}.`
                : 'Ainda fora de 2029: falta contrato que chegue até lá.'
            }
          />
        ))}
        {rumo && !rumo.alugueis.length && <Item nome="Aluguel" valor={FALTA} />}
        <Item
          nome="Imóveis"
          valor={rumo && rumo.valorDosImoveis > 0 ? cheio(rumo.valorDosImoveis) : FALTA}
          nota="Para 2029, conta só o aluguel. O valor do imóvel não vira renda."
        />
        {!!rumo && rumo.rendaCerta > 0 && (
          <Item nome="Renda certa em 2029" valor={`${cheio(rumo.rendaCerta)} por mês`} />
        )}
      </Grupo>
      <Grupo titulo="Fora até voltar">
        <Item
          nome="Dinheiro emprestado"
          valor={fora.emprestado === null ? FALTA : reais(fora.emprestado)}
          nota={
            fora.emprestado === null
              ? 'Nenhum empréstimo anotado em Investimentos.'
              : d.volta
                ? `Se voltar no prazo e for guardado, 2029 ganha ${cheio(d.volta)} por mês.`
                : 'Só conta para 2029 quando voltar.'
          }
        />
        {fora.emNegocios > 0 && (
          <Item nome="Dinheiro posto em negócios" valor={reais(fora.emNegocios)} nota="Só conta quando voltar." />
        )}
      </Grupo>
      <Grupo titulo="Extra, separado">
        <Item
          nome="Retorno de negócios neste mês"
          valor={fora.retorno === null ? FALTA : reais(fora.retorno)}
          nota="Não conta como renda certa em 2029. O que vocês guardarem dele, conta."
        />
      </Grupo>
      <Grupo titulo="Falta informar">
        <Item nome="Energia solar" valor={FALTA} nota="Enquanto faltar, ela fica fora da conta de 2029." />
      </Grupo>
    </section>
  )
}
