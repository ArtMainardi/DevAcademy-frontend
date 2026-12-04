# DevAcademy Frontend

## Como executar
1. Inicie o backend em `http://localhost:28080` (ajuste em `scripts/config/api-config.js`).
2. Sirva esta pasta por um servidor HTTP estático (ex.: `python -m http.server 8000`); não abra por `file://`.
3. Acesse `http://localhost:8000/` → Login/Cadastro → Explorar.

## Páginas
Explorar (busca por texto e #hashtag, ordenação) · Detalhe (painel de informações, curtir, avaliar, comentar, solicitar correção) ·
Meus conteúdos · Criar/Editar (com sugestão de hashtags) · Histórico · Hashtags · Correções (gerenciar/criar) ·
Colaboração (convites recebidos/enviados, colaboradores) · Notificações · Perfil · Configurações.

## ID do usuário
O login documentado devolve só o JWT. O front usa `userId` do login se existir; senão identifica o usuário pelo e-mail do token
(`scripts/core/session.js`). **Recomendado ao backend:** devolver `userId` no login ou expor `GET /api/users/me`.

## Lacunas da API (o front contorna ou sinaliza)
- Sem endpoint de **consultar curtidas (contagem)** e de **média por documento** → média calculada a partir de `GET .../ratings`.
- Sem listagem de **convites enviados** → registro local no navegador + cancelamento via API.
- Sem **conteúdos em que colaboro** → montado a partir de convites aceitos + `collaborators`.
- Sem endpoint de **alterar senha** e de **listar conteúdos por usuário** (perfil filtra `explore`).
- Sem **bloqueio de publicação** exposto (RF040) e **credibilidade consolidada** (RN017).
