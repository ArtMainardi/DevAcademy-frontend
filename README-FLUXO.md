# DevAcademy Frontend — fluxo integrado

## Como executar
1. Inicie o backend em `http://localhost:28080`.
2. Sirva esta pasta por um servidor HTTP estático (não abra os HTML diretamente por `file://`, pois os módulos ES usam imports).
3. Acesse `index.html`.
4. Crie uma conta, entre e o sistema encaminhará para **Explorar Conteúdos**.

## Navegação integrada
- `index.html` encaminha para Explorar quando há token, ou para Login quando não há.
- Login retorna para a rota solicitada quando ela é interna e válida; sem `returnTo`, vai para Explorar.
- Páginas protegidas compartilham a navegação superior: Explorar, Meus conteúdos, Criar conteúdo e Sair.
- Os links de detalhe, edição e histórico usam o ID do conteúdo na URL.
- Busca e detalhe foram ajustados para resolver seus caminhos corretamente.
- O link de cadastro para Login foi corrigido.

## Limitação que depende do backend
O endpoint de login informado para este projeto retorna `token`, `tokenType`, `expiresIn` e `message`, mas não retorna `userId`. Algumas rotas existentes exigem esse ID em `X-User-Id` ou na URL. O frontend não deve deduzi-lo do JWT nem usar um valor fixo.

Foi adicionado `scripts/core/session.js` para centralizar esse dado quando o backend passar a fornecê-lo. Até lá, operações que dependem de `userId` não podem ser concluídas com segurança (por exemplo, Meus conteúdos, histórico e ações de proprietário que exigem esse header). Para fechar esse fluxo, o backend deve disponibilizar o ID do usuário autenticado de forma documentada, por exemplo na resposta de login ou por um endpoint autenticado de sessão. Depois disso, conecte a resposta a `setCurrentUserId()`.

## Observações
- A presença de um token no navegador não prova que ele seja válido; a API continua responsável por validar o JWT e as permissões.
- Os módulos de colaboração, notificações, perfil e hashtags não existem ainda neste ZIP; esta integração cobre as páginas e funcionalidades que estavam presentes no projeto enviado.
