// Carteira (15/12/2026, pedido do Galdino nos testes no celular): Cartões e Investimentos numa aba só.
// Não refaz nada: mostra as telas que já existem (Cartões e Guardado) com uma barra para trocar.
// O endereço guarda a parte aberta (#/carteira?investimentos), então voltar e compartilhar o link funcionam.
import { lazy, Suspense, useEffect, useState } from 'react'
import { Icone } from '../../componentes/Icone'
import { Carregando } from '../../componentes/Carregando'
import { DinheiroAplicado } from '../../componentes/DinheiroAplicado'
import { MapaCarteira } from '../../componentes/MapaCarteira'
import { SugestaoCarteira } from '../../componentes/SugestaoCarteira'
import { InformarSaldo } from '../planejamento/SaldoConta'

const Cartoes = lazy(() => import('../cartoes/Cartoes').then(m => ({ default: m.Cartoes })))
const Guardado = lazy(() => import('../guardado/Guardado').then(m => ({ default: m.Guardado })))

type Parte = 'cartoes' | 'investimentos'
const parteDoEndereco = (): Parte => (/[?&]investimentos\b/.test(location.hash) ? 'investimentos' : 'cartoes')

export function Carteira() {
  const [parte, setParte] = useState<Parte>(parteDoEndereco)
  useEffect(() => {
    const ouvir = () => setParte(parteDoEndereco())
    window.addEventListener('hashchange', ouvir)
    return () => window.removeEventListener('hashchange', ouvir)
  }, [])
  const trocar = (p: Parte) => {
    setParte(p)
    history.replaceState(null, '', '#/carteira' + (p === 'investimentos' ? '?investimentos' : ''))
  }
  return (
    <div>
      <SugestaoCarteira />
      <DinheiroAplicado />
      <MapaCarteira FolhaSaldo={InformarSaldo} />
      <div className="segbar">
        <div className="seg compacta" role="group" aria-label="Parte da carteira">
          <button type="button" aria-pressed={parte === 'cartoes'} onClick={() => trocar('cartoes')}>
            <Icone nome="cartoes" />
            Cartões
          </button>
          <button type="button" aria-pressed={parte === 'investimentos'} onClick={() => trocar('investimentos')}>
            <Icone nome="guardado" />
            Investimentos
          </button>
        </div>
      </div>
      <Suspense fallback={<Carregando />}>{parte === 'cartoes' ? <Cartoes /> : <Guardado />}</Suspense>
    </div>
  )
}
