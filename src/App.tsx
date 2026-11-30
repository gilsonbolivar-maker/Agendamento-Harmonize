import { useEffect, useState } from 'react'
import { Cabecalho } from './componentes/Cabecalho'
import { EscolherProcedimento } from './componentes/EscolherProcedimento'
import { EscolherData } from './componentes/EscolherData'
import { EscolherHorario } from './componentes/EscolherHorario'
import { FormularioSolicitacao } from './componentes/FormularioSolicitacao'
import { Confirmacao } from './componentes/Confirmacao'
import { listarProcedimentos } from './lib/api'
import type { Passo, Procedimento } from './lib/tipos'

export default function App() {
  const [passo, setPasso] = useState<Passo>('procedimento')
  const [procedimentos, setProcedimentos] = useState<Procedimento[] | null>(null)
  const [erroProcedimentos, setErroProcedimentos] = useState<string | null>(null)
  const [tentativa, setTentativa] = useState(0)
  const [procedimento, setProcedimento] = useState<Procedimento | null>(null)
  const [dataIso, setDataIso] = useState<string | null>(null)
  const [hora, setHora] = useState<string | null>(null)
  const [nomeEnviado, setNomeEnviado] = useState('')

  useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    const ajustar = () => {
      const altura = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)
      document.documentElement.style.setProperty('--teclado', `${viewport.scale === 1 ? altura : 0}px`)
    }
    viewport.addEventListener('resize', ajustar)
    viewport.addEventListener('scroll', ajustar)
    return () => {
      viewport.removeEventListener('resize', ajustar)
      viewport.removeEventListener('scroll', ajustar)
      document.documentElement.style.removeProperty('--teclado')
    }
  }, [])

  useEffect(() => {
    let ativo = true
    setErroProcedimentos(null)
    setProcedimentos(null)
    listarProcedimentos()
      .then((lista) => { if (ativo) setProcedimentos(lista) })
      .catch((e) => { if (ativo) setErroProcedimentos(e instanceof Error ? e.message : 'Não foi possível carregar os procedimentos.') })
    return () => { ativo = false }
  }, [tentativa])

  function reiniciar() {
    setPasso('procedimento')
    setProcedimento(null)
    setDataIso(null)
    setHora(null)
    setNomeEnviado('')
  }

  return (
    <div className="pagina">
      <div className="envelope">
        <Cabecalho />

        {passo === 'procedimento' && (
          <EscolherProcedimento
            procedimentos={procedimentos}
            erro={erroProcedimentos}
            onTentarNovamente={() => setTentativa((n) => n + 1)}
            onEscolher={(p) => { setProcedimento(p); setPasso('data') }}
          />
        )}

        {passo === 'data' && procedimento && (
          <EscolherData
            procedimento={procedimento}
            onEscolher={(iso) => { setDataIso(iso); setPasso('horario') }}
            onVoltar={() => setPasso('procedimento')}
          />
        )}

        {passo === 'horario' && procedimento && dataIso && (
          <EscolherHorario
            procedimento={procedimento}
            dataIso={dataIso}
            onEscolher={(h) => { setHora(h); setPasso('formulario') }}
            onVoltar={() => setPasso('data')}
            onEscolherOutroDia={() => setPasso('data')}
          />
        )}

        {passo === 'formulario' && procedimento && dataIso && hora && (
          <FormularioSolicitacao
            procedimento={procedimento}
            dataIso={dataIso}
            hora={hora}
            onEnviado={(nome) => { setNomeEnviado(nome); setPasso('concluido') }}
            onVoltar={() => setPasso('horario')}
          />
        )}

        {passo === 'concluido' && procedimento && dataIso && hora && (
          <Confirmacao
            procedimento={procedimento}
            dataIso={dataIso}
            hora={hora}
            nome={nomeEnviado}
            onNovaSolicitacao={reiniciar}
          />
        )}
      </div>
    </div>
  )
}
