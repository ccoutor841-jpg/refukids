# Autenticação segura — Refukids

## Estado desta etapa

Este branch prepara a base de autenticação no Supabase. A aplicação Expo ainda mantém os registros de crianças no SQLite local e ainda não está conectada ao Supabase para esses dados; portanto, o login ainda não está ativo no aplicativo e esta migration/função precisam ser implantadas e testadas antes de qualquer uso real.

## Como a senha será protegida

- Não colocar senha, hash, service-role key ou credencial administrativa no código do aplicativo, no GitHub ou em arquivos `.env` versionados.
- O Supabase Auth recebe a senha por HTTPS, verifica-a e armazena somente hash bcrypt com salt aleatório. O aplicativo não calcula nem guarda o hash.
- A chave `SUPABASE_SERVICE_ROLE_KEY` fica exclusivamente nos secrets do ambiente Supabase Edge Functions. Nunca usar essa chave no aplicativo.
- O nome de usuário fica na tabela `public.profiles`; a senha fica sob responsabilidade exclusiva do Supabase Auth.
- Mensagens de falha de login são genéricas para não revelar se o usuário existe.

## Identificador da conta administrativa inicial

O nome de usuário administrativo escolhido para a primeira conta é `árearefugio`. A conta Auth correspondente deve ser criada no painel do Supabase, com um e-mail administrativo real controlado pela igreja e uma senha forte definida diretamente no painel. Depois, registrar o perfil como administrador ativo.

Exemplo de SQL de bootstrap — substituir o e-mail pelo endereço real da conta criada no Supabase:

```sql
insert into public.profiles (id, username, full_name, role, status, approved_at)
select id, 'árearefugio', 'Administrador principal', 'admin', 'active', now()
from auth.users
where lower(email) = lower('EMAIL_ADMINISTRATIVO_REAL')
on conflict (id) do update
set username = excluded.username,
    role = 'admin',
    status = 'active',
    approved_at = now();
```

Não executar o SQL com o texto de exemplo. Confirmar que a conta Auth existe e que o e-mail está correto antes de aplicar o bootstrap.

## Login por nome de usuário e CPF\n\nO login aceita o nome de usuário para administradores e o CPF para colaboradores. O CPF é normalizado e transformado em HMAC-SHA256 no servidor com o segredo `LOGIN_LOOKUP_HMAC_SECRET`; a tabela guarda apenas esse identificador derivado em `cpf_lookup_hash`, nunca o CPF puro. O segredo HMAC deve ser longo, aleatório e configurado como secret da Edge Function. O fluxo de cadastro precisa calcular e gravar o mesmo HMAC no servidor antes que o colaborador possa entrar.\n\n

A Edge Function `login-with-username` recebe username e senha, procura no servidor o perfil ativo e delega a verificação da senha ao Supabase Auth. O e-mail interno associado à conta nunca é retornado ao cliente. O aplicativo deverá chamar a função e configurar a sessão recebida no cliente Supabase.

Configure `ALLOWED_ORIGINS` com os domínios exatos usados pelo app web e configure `LOGIN_LOOKUP_HMAC_SECRET` com um segredo aleatório forte. A autenticação do Supabase também deve manter seus limites de tentativas habilitados. Antes de produção, adicionar uma camada de rate limit/WAF para a função conforme o domínio de hospedagem e testar bloqueio de tentativas repetidas.

## Implantação pendente

1. Criar um projeto Supabase controlado pela igreja.
2. Aplicar a migration `supabase/migrations/202612270001_profiles_and_admin_roles.sql`.
3. Criar a conta Auth administrativa no painel, com e-mail real controlado pela igreja e senha forte nova.
4. Aplicar o SQL de bootstrap acima, trocando o placeholder pelo e-mail correto.
5. Implantar `supabase/functions/login-with-username/index.ts`.
6. Configurar os secrets/variáveis da Edge Function e os domínios permitidos.
7. Integrar o cliente Expo, telas de login, logout, aprovação de colaboradores e políticas RLS para os dados das crianças.
8. Testar em ambiente separado antes de qualquer migração de dados reais.

## Dados centrais e trilha de auditoria

A migration `supabase/migrations/202612270002_children_rooms_audit.sql` cria salas, associações de colaboradores por sala, cadastros de crianças, eventos de auditoria e o bucket privado `refukids-photos`.

- Cada cadastro recebe automaticamente o usuário autenticado como autor.
- Ao registrar uma entrega, o banco grava automaticamente o usuário e o horário da entrega. O autor original do cadastro não é sobrescrito.
- Colaboradores só consultam e alteram registros das salas às quais foram associados; administradores ativos podem consultar todas as salas.
- Os eventos de auditoria não podem ser inseridos, alterados ou apagados pelo cliente. Administradores ativos podem consultá-los.
- As fotos ficam em bucket privado; o caminho do arquivo deve começar pelo UUID da sala.

A migration ainda precisa ser executada e testada em projeto Supabase. Não insira dados reais de crianças até validar RLS, fluxo de fotos, auditoria, backup e controles de retenção com contas de teste.

## Importante

A migration controla somente os perfis e seus papéis iniciais. Ela ainda não implementa autorização para tabelas de crianças, fotos, histórico de entrega ou auditoria. Esses dados não devem ser publicados no Supabase até que suas políticas RLS e regras de armazenamento privado estejam implementadas e testadas.
