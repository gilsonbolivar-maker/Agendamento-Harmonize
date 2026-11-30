import type { Procedimento } from '../lib/tipos'

type Props = {
  procedimentos: Procedimento[] | null
  erro: string | null
  onEscolher: (p: Procedimento) => void
  onTentarNovamente: () => void
}

export function EscolherProcedimento({ procedimentos, erro, onEscolher, onTentarNovamente }: Props) {
  return (
    <section className="cartao">
      <h2>Escolha o procedimento</h2>
      <div style={{ marginTop: '.9rem' }}>
        {erro && (
          <>
            <p className="erro">{erro}</p>
            <button className="secundario" type="button" onClick={onTentarNovamente} style={{ marginTop: '.7rem' }}>Tentar novamente</button>
          </>
        )}
        {!erro && procedimentos === null && <p className="ajuda">Carregando procedimentos…</p>}
        {!erro && procedimentos !== null && procedimentos.length === 0 && (
          <p className="vazio">Nenhum procedimento disponível para agendamento online no momento.</p>
        )}
        {!erro && procedimentos && procedimentos.length > 0 && (
          <div className="grade-opcoes">
            {procedimentos.map(p => (
              <button key={p.id} className="opcao" onClick={() => onEscolher(p)}>
                <span className="rotulo">
                  <span>{p.nome}</span>
                  <small>{p.duracao_min} min{p.area ? ` · ${p.area}` : ''}</small>
                </span>
                <span aria-hidden="true">›</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
