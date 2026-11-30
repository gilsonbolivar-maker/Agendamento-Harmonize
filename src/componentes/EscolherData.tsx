import { useEffect, useState } from 'react'
import { dataCurta, diaSemana, hojeISO, somaDias } from '../lib/datas'
import { listarDias } from '../lib/api'
import type { Procedimento } from '../lib/tipos'

const NOMES_CURTOS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']

type Props = {
  procedimento: Procedimento
  onEscolher: (dataIso: string) => void
  onVoltar: () => void
}

export function EscolherData({ procedimento, onEscolher, onVoltar }: Props) {
  const [dias, setDias] = useState<string[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [tentativa, setTentativa] = useState(0)
  const hoje = hojeISO()
  const amanha = somaDias(hoje, 1)

  useEffect(() => {
    let ativo = true
    setDias(null)
    setErro(null)
    listarDias()
      .then((lista) => { if (ativo) setDias(lista) })
      .catch((e) => { if (ativo) setErro(e instanceof Error ? e.message : 'Não foi possível carregar as datas.') })
    return () => { ativo = false }
  }, [tentativa])

  return (
    <section className="cartao">
      <button type="button" className="voltar" onClick={onVoltar}>‹ Voltar</button>
      <h2>Escolha a data</h2>
      <p className="ajuda" style={{ margin: '.3rem 0 .9rem' }}>{procedimento.nome}</p>
      {erro && (
        <>
          <p className="erro">{erro}</p>
          <button type="button" className="secundario" onClick={() => setTentativa((n) => n + 1)} style={{ marginTop: '.7rem' }}>Tentar novamente</button>
        </>
      )}
      {!erro && dias === null && <p className="ajuda">Carregando datas…</p>}
      {!erro && dias !== null && dias.length === 0 && (
        <p className="vazio">A agenda está indisponível no momento. Fale pelo WhatsApp.</p>
      )}
      {!erro && dias && dias.length > 0 && (
        <div className="grade-dias">
          {dias.map((iso) => (
            <button type="button" key={iso} className="dia-botao" onClick={() => onEscolher(iso)}>
              <strong>{iso === hoje ? 'Hoje' : iso === amanha ? 'Amanhã' : dataCurta(iso).slice(0, 5)}</strong>
              <span>{NOMES_CURTOS[diaSemana(iso)]}</span>
            </button>
          ))}
        </div>
      )}
    </section>
  )
}
