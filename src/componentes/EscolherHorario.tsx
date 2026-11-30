import { useEffect, useState } from 'react'
import { dataCurta, diaSemana, hojeISO, somaDias } from '../lib/datas'
import { listarHorariosLivres } from '../lib/api'
import type { Procedimento } from '../lib/tipos'

const NOMES_DIA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

type Props = {
  procedimento: Procedimento
  dataIso: string
  onEscolher: (hora: string) => void
  onVoltar: () => void
  onEscolherOutroDia: () => void
}

export function EscolherHorario({ procedimento, dataIso, onEscolher, onVoltar, onEscolherOutroDia }: Props) {
  const [horarios, setHorarios] = useState<string[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    let cancelado = false
    setHorarios(null)
    setErro(null)
    listarHorariosLivres(dataIso, procedimento.id)
      .then(lista => { if (!cancelado) setHorarios(lista) })
      .catch(e => { if (!cancelado) setErro(e instanceof Error ? e.message : 'Não foi possível carregar os horários.') })
    return () => { cancelado = true }
  }, [dataIso, procedimento.id])

  const hoje = hojeISO()
  const amanha = somaDias(hoje, 1)
  const rotuloData = dataIso === hoje ? 'hoje' : dataIso === amanha ? 'amanhã' : `${NOMES_DIA[diaSemana(dataIso)]}, ${dataCurta(dataIso)}`

  return (
    <section className="cartao">
      <button type="button" className="voltar" onClick={onVoltar}>‹ Voltar</button>
      <h2>Escolha o horário</h2>
      <p className="ajuda" style={{ margin: '.3rem 0 .9rem' }}>{procedimento.nome} · {rotuloData}</p>
      {erro && <p className="erro">{erro}</p>}
      {!erro && horarios === null && <p className="ajuda">Carregando horários…</p>}
      {!erro && horarios !== null && horarios.length === 0 && (
        <div className="vazio">
          <p>Não há horários disponíveis neste dia.</p>
          <button type="button" className="ligacao" style={{ marginTop: '.5rem' }} onClick={onEscolherOutroDia}>Escolher outro dia</button>
        </div>
      )}
      {!erro && horarios && horarios.length > 0 && (
        <div className="grade-horarios">
          {horarios.map(h => (
            <button type="button" key={h} className="hora-botao" onClick={() => onEscolher(h)}>{h}</button>
          ))}
        </div>
      )}
    </section>
  )
}
