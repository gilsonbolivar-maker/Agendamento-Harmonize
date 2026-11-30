# Agendamento online Harmonize

Página pública, separada do app da clínica, para solicitar um horário com a Dra. Jimena Andrade (harmonização orofacial), em Caetité — BA. O paciente vê só horários livres e envia um pedido **pendente**. A clínica confirma ou recusa na agenda autenticada. O papel anônimo não lê dado de paciente.

Este diretório é a versão final, juntando o melhor do Codex (RPCs e trava da agenda) com a interface em passos do Claude, mais a revisão de segurança da Erika.

## Desenvolvimento local

Node.js 22 ou mais recente.

```sh
npm ci
npm run dev
```

O `.env.example` documenta as variáveis opcionais. Sem um `.env`, o app usa a URL e a chave publicável já usadas no Harmonize. `npm run build` verifica o TypeScript e gera a pasta `dist`.

## Migração

**Não aplique o SQL sozinho.** A migração `supabase/migrations/002_agendamento_publico.sql` deve ser revista e aplicada só depois da `001_harmonize.sql`, por quem mantém o banco. O front só funciona de verdade depois que ela estiver no projeto Supabase.

O que a migração faz:

- Cria `clinica_solicitacoes` com RLS. O `anon` não tem GRANT de tabela. A equipe autenticada só lê colunas de triagem (sem hash de IP).
- RPCs públicas `SECURITY DEFINER` com `search_path` vazio: `agenda_procedimentos`, `agenda_dias`, `agenda_horarios_livres(data, serviço)` e `agenda_solicitar`. O anônimo só pode executá-las.
- `agenda_dias` e os horários livres não devolvem ocupados, nomes nem motivos de bloqueio.
- Uma solicitação pendente ocupa o horário. Há exclusão GiST para intervalos sobrepostos e a mesma trava da agenda privada (`pg_advisory_xact_lock(73457001)`).
- Limite de 3 pedidos por telefone em 24 horas e 8 por IP com hash salgado (cabeçalhos `x-real-ip`, `cf-connecting-ip` ou `x-forwarded-for`).
- RPCs da equipe: listar, confirmar (cria ou reutiliza o paciente e abre a marcação) e recusar. Só `dentista` e `assistente`.
- A função interna `agenda_expediente` não tem GRANT.

A integração prevista com a agenda privada está em [SPEC_HARMONIZE.md](SPEC_HARMONIZE.md).

Não publique nem dê push a partir daqui até a Erika e o Gilson autorizarem.

## Publicação

A página pública fica em https://gilsonbolivar-maker.github.io/Agendamento-Harmonize/.
