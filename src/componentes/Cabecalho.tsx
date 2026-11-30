import { CLINICA } from '../lib/config'

export function Cabecalho() {
  return (
    <header className="cabecalho">
      <h1>Dra. {CLINICA.nome}</h1>
      <p>{CLINICA.subtitulo} · {CLINICA.cidade}</p>
    </header>
  )
}
