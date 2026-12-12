# 🥂 Ano Novo das Imolas Supremas

Plataforma para organizar a festa de Réveillon: carrinho compartilhado de bebidas, contribuições via PIX com comprovante,
lista de convidados, playlist colaborativa, galeria de fotos e vídeos, ideias, votação secreta da **Imola do Ano** e brindes.

**Stack:** Next.js 15 (App Router) + TypeScript · Tailwind CSS · Supabase (Postgres, Auth, Storage, RLS) · Gmail ou Resend (e-mails) · Vercel.

---

## ✨ Funcionalidades

| Aba | O que faz |
| --- | --- |
| **Entrada** | Sem senha e sem cadastro: nome + e-mail + código de convite, e a pessoa recebe um link de acesso por e-mail. |
| **Início** | Nome da festa, contagem regressiva, confirmados, total arrecadado, itens no carrinho, últimas atualizações e atalhos. |
| **Bebidas** | Links das 2 lojas, adicionar bebida (nome, imagem, preço, quantidade, loja), subtotal automático, alterar quantidade, remover, total, divisão entre participantes, autor de cada item. |
| **Checkout** | Nome, e-mail, WhatsApp, valor e upload do comprovante PIX (imagem/PDF). Registra o pedido como **Pendente**. Nenhuma cobrança é feita pelo site. |
| **Pagamentos** | Histórico do participante com status (Pendente / Aprovado / Rejeitado), link para o comprovante e botão para receber o resumo por e-mail. |
| **Convidados** | Cadastro próprio + convidados que vai levar (nome, WhatsApp), acompanhantes, observações. Lista com busca, edição, remoção, status e botão de WhatsApp. Telefones visíveis só para quem cadastrou e para o admin. |
| **Músicas** | Músicas, playlists e sets de DJ com link do Spotify/YouTube/SoundCloud, curtidas e ranking. |
| **Memórias** | Upload de fotos (15 MB) e vídeos (50 MB), legenda, autor, data, mosaico, tela cheia, curtidas e comentários. |
| **Ideias** | Sugestões por categoria, curtidas e status (Recebida, Em análise, Aprovada, Recusada) definido pelo admin. |
| **Imola do Ano** | Votação secreta, 1 voto por pessoa, sem parcial; só o admin encerra; página de anúncio com suspense e confete. Prêmio: **um brinde misterioso da Depy** 🎁 (não revelado). |
| **Brindes** | Cards de ideias de brindes com votação. |
| **Perfil** | E-mail para receber as confirmações de pagamento. |
| **Admin** | Pagamentos (aprovar/rejeitar + e-mail automático), participantes (papéis, exclusão), votações (criar, candidatos, encerrar, resultado), moderação de memórias, ideias, lojas/PIX, fotos da musa, e-mails de notificação e log de envios. Convidados e bebidas: o admin edita tudo direto nas abas. |

---

## 🔐 Segurança e privacidade

- **RLS em todas as tabelas** (`supabase/schema.sql`). Participantes só alteram o que criaram; admin é verificado no banco por `is_admin()`.
- **Papel de admin protegido:** o usuário só pode atualizar `full_name` e `notification_email` (permissão por coluna).
- **Telefones** ficam na tabela `guest_contacts`, legível só por quem cadastrou e pelo admin. A lista pública mostra só `•••• 1234`. O botão de WhatsApp passa por `/api/guests/[id]/whatsapp`, que redireciona sem expor o número na página.
- **Votação secreta:** `ballots` registra *quem votou* (sem candidato) e `votes` registra *o voto* (sem usuário e sem horário). Não existe ligação entre as duas. `votes` não tem nenhuma política RLS, então ninguém lê pela API, nem o admin. O resultado sai só pela função `poll_results()`, que só responde depois do encerramento. Voto duplicado é bloqueado pela chave primária `(poll_id, user_id)`. Votação encerrada não pode ser reaberta (trigger).
  > Observação honesta: quem tem acesso direto ao banco com a chave `service_role` consegue ler qualquer tabela. Mesmo assim, o modelo de dados não guarda quem votou em quem.
- **Uploads:** buckets com limite de tamanho e tipos MIME; cada usuário só grava na própria pasta. Depois do upload, o servidor lê os **primeiros bytes reais** do arquivo (magic bytes) e rejeita/apaga HTML, SVG, executáveis ou arquivos acima do limite. Comprovantes e memórias ficam em buckets **privados** e são abertos via links assinados temporários.
- Chave `service_role` usada **somente** em rotas de servidor, após checar a sessão.
- Cabeçalhos de segurança (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`) em `next.config.mjs`.
- E-mails **nunca são simulados**: se nem Gmail nem Resend estiverem configurados, o envio fica registrado como "não configurado" no log do admin.

---

## 🚀 Como configurar

### 1. Requisitos
- Node.js 20+ e npm
- Conta gratuita no [Supabase](https://supabase.com), no [Resend](https://resend.com) e na [Vercel](https://vercel.com)

### 2. Instalar
```bash
npm install
cp .env.example .env.local
```

### 3. Supabase
1. Crie um projeto em **supabase.com → New project**. Na criação, deixe marcado **"Grant API access to new tables automatically"**: o schema conta com esse acesso padrão e protege cada tabela com RLS.
2. Abra **SQL Editor → New query**, cole todo o conteúdo de `supabase/schema.sql` e execute.
3. Em seguida, execute `supabase/seed.sql` (ideias de brindes, chaves de configuração e a votação "Imola do Ano").
4. Em **Project Settings → API**, copie para o `.env.local`:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public` → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` → `SUPABASE_SERVICE_ROLE_KEY` (**secreta**, nunca exponha)
5. Em **Authentication → URL Configuration**:
   - *Site URL*: `http://localhost:3000` (depois troque pela URL da Vercel)
   - *Redirect URLs*: adicione `http://localhost:3000/**` e `https://SEU-SITE.vercel.app/**`
6. **Entrada sem senha:** ninguém cria conta nem senha. A pessoa coloca nome, e-mail e o código de convite.
   - **Com código de convite definido**, quem acerta o código entra na hora, sem confirmar o e-mail. O código passa a ser a única prova: quem tiver o código e souber o e-mail de outra pessoa entra como ela. Por isso **administradores sempre entram por link no e-mail**.
   - **Sem código definido**, todos entram por link no e-mail (link mágico).
   - Em **Authentication → Providers → Email**, deixe *Email* habilitado.
   - Em **Authentication → Sign In / Providers**, **desligue "Allow new users to sign up"**. O site cria o acesso pelo servidor, só depois de conferir o código de convite. Assim ninguém entra direto pela API do Supabase.
   - **Template do e-mail (obrigatório para funcionar em qualquer aparelho):** em **Authentication → Emails → Templates → Magic Link**, use:
     ```html
     <h2>Ano Novo das Imolas Supremas 🥂</h2>
     <p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email">Entrar na festa</a></p>
     ```
     Com esse link, a pessoa pode pedir o acesso no computador e abrir o e-mail no celular, inclusive no navegador interno do Gmail ou WhatsApp.
   - **SMTP (obrigatório):** o envio padrão do Supabase só entrega para membros da organização, poucos e-mails por hora, e não deixa editar o template acima. Configure um SMTP próprio em
     **Authentication → Emails → SMTP Settings**: com Gmail, veja o passo 5; com Resend, host `smtp.resend.com`, porta `465`, usuário `resend`, senha = sua `RESEND_API_KEY`, remetente = o mesmo domínio verificado no Resend.
   - **Código de convite:** defina em **/admin → Acesso** (ou na variável `INVITE_CODE`) e mande só no grupo da festa. Use um código longo e difícil de adivinhar. Sem código, a entrada volta a ser só por link no e-mail, para qualquer pessoa com o endereço do site.
7. Plano gratuito do Supabase: o limite global de upload é 50 MB, que já é o limite dos vídeos.

### 4. Tornar-se administrador
Entre no site uma vez com seu e-mail (link mágico) e depois rode no SQL Editor:
```sql
update public.profiles set role = 'admin' where email = 'seu-email@exemplo.com';
```
A partir daí, outros admins podem ser promovidos pelo painel **/admin → Participantes**.

### 5. E-mails reais (Gmail ou Resend)
Escolha uma opção. Se as duas estiverem preenchidas, o Gmail tem prioridade.

**Opção A — Gmail (sem domínio próprio)**
1. Na conta do Gmail que vai enviar, ative a verificação em duas etapas e crie uma **senha de app** em [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords).
2. Defina `GMAIL_USER` (o endereço do Gmail) e `GMAIL_APP_PASSWORD` (a senha de app). Limite do Gmail: cerca de 500 e-mails por dia.
3. No Supabase, em **Authentication → Emails → SMTP Settings**, use a mesma conta: host `smtp.gmail.com`, porta `465`, usuário = o endereço do Gmail, senha = a senha de app, remetente = o mesmo endereço.

**Opção B — Resend (com domínio próprio)**
1. Em **resend.com → API Keys**, crie uma chave → `RESEND_API_KEY`.
2. Em **Domains**, verifique seu domínio e use um remetente dele em `EMAIL_FROM` (ex.: `Imolas Supremas <festa@seudominio.com>`).
   Sem domínio verificado, o Resend só entrega para o e-mail dono da conta.

`ADMIN_NOTIFICATION_EMAILS`: e-mails que recebem aviso de novo comprovante (também editáveis em **/admin → E-mails**).

E-mails enviados:
- **Para o admin**, quando um comprovante é enviado.
- **Para o participante**, quando o pagamento é aprovado ou rejeitado, ou quando ele clica em "Receber por e-mail". O e-mail traz nome, produtos, valor pago, data e status.

### 6. Rodar localmente
```bash
npm run dev        # http://localhost:3000
npm test           # testes de validação e de detecção de tipo de arquivo
npm run typecheck
npm run build
```

### 7. Configurar a festa (painel /admin)
- **Lojas e PIX:** nome e link das 2 lojas, chave PIX e titular, número de pessoas para dividir o carrinho.
- **Site → Fotos da musa:** envie fotos da Andressa Urach **somente se tiverem direito de uso** (autorização ou licença) e informe o crédito. O projeto não traz nenhuma foto embutida, nem imagens de outras pessoas no lugar dela.
- **Votações:** adicione os candidatos da "Imola do Ano". Na hora certa, clique em **Encerrar e revelar**.

---

## ☁️ Publicar na Vercel
1. Envie este repositório ao GitHub (já está).
2. Em **vercel.com → Add New → Project**, importe o repositório.
3. Em **Environment Variables**, cadastre todas as variáveis do `.env.example`, com `NEXT_PUBLIC_SITE_URL` = URL final (ex.: `https://imolas.vercel.app`).
4. Clique em **Deploy**.
5. Volte ao Supabase → Authentication → URL Configuration e atualize *Site URL* e *Redirect URLs* com o domínio da Vercel.

---

## 🗂️ Estrutura
```
supabase/schema.sql         tabelas, RLS, funções (voto secreto, estatísticas), storage
supabase/seed.sql           brindes, configurações e votação inicial
src/middleware.ts           sessão e proteção das páginas
src/lib/                    clientes Supabase, e-mail (Gmail ou Resend), validação (zod), verificação de uploads
src/app/                    páginas (bebidas, convidados, músicas, memórias, ideias, imola-do-ano, brindes, perfil, admin)
src/app/api/                rotas de servidor (contribuições, comprovantes, memórias, WhatsApp, admin)
tests/                      testes automatizados (node --test)
```
