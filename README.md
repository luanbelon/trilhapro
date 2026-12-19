# TrilhaPro

Aplicação web para analisar editais de concursos públicos brasileiros, decidir a participação e acompanhar trilhas de estudo personalizadas.

A interface está em português do Brasil. O fluxo principal é: enviar o PDF, analisar o edital, apresentar o concurso, decidir a participação e, somente depois da confirmação, gerar a trilha.

## O que o sistema faz

- Autenticação simples para proteger os dados
- Upload de PDF com validação do tipo real, limite de tamanho, hash e armazenamento privado
- Processamento persistido por etapas, retomável após sair da página ou reiniciar o processo, com nova tentativa e cancelamento
- Extração estruturada com Google Gemini, validada por Zod
- Decisão de participação: quero participar, decidir depois ou arquivar
- Controle de inscrição separado do interesse
- Trilha, cronograma, timer, revisões, calendário, alertas e estatísticas
- Modo demonstração local, sempre identificado, com concursos fictícios

Uma análise simulada nunca é apresentada como análise real. Sem `GEMINI_API_KEY`, o PDF é salvo e o processamento informa que a análise real está indisponível.

## Requisitos

- Node.js 20.9 ou superior
- PostgreSQL 14 ou superior
- Opcional: conta Neon, chave do Gemini e armazenamento S3 ou Vercel Blob

## Instalação local

```bash
cp .env.example .env
npm install
npx prisma migrate dev
npx prisma db seed
npm run dev
```

Abra `http://localhost:3000`.

Em modo demonstração, entre com o e-mail e a senha definidos em `AUTH_EMAIL` e `AUTH_PASSWORD`.

## PostgreSQL local

Se o Neon não estiver disponível, use um banco local e mantenha `DATABASE_URL` apontando para ele:

```bash
sudo -u postgres psql -c "CREATE USER trilhapro WITH PASSWORD 'trilhapro';"
sudo -u postgres psql -c "CREATE DATABASE trilhapro OWNER trilhapro;"
```

Exemplo:

```env
DATABASE_URL="postgresql://trilhapro:trilhapro@localhost:5432/trilhapro?schema=public"
```

## Neon

1. Crie um projeto no Neon.
2. Copie a connection string com `sslmode=require`.
3. Defina `DATABASE_URL` com esse valor.
4. Execute `npx prisma migrate deploy`.

Não é necessário alterar o código para trocar o banco local pelo Neon.

## Gemini

1. Crie uma chave em Google AI Studio.
2. Defina `GEMINI_API_KEY`.
3. Opcionalmente ajuste `GEMINI_MODEL`.

Sem a chave, o restante da aplicação continua funcionando. A análise de um PDF enviado permanece pendente ou falha com mensagem explícita. O seed de demonstração não substitui uma análise real.

## Armazenamento privado

O padrão local grava os PDFs em `.data/uploads` e só entrega o arquivo para o usuário autenticado.

Se `STORAGE_DRIVER=s3` e as credenciais `S3_BUCKET`, `S3_REGION`, `S3_ACCESS_KEY_ID` e `S3_SECRET_ACCESS_KEY` estiverem presentes, o PDF é gravado e lido no bucket privado. Se `STORAGE_DRIVER=vercel-blob` e `BLOB_READ_WRITE_TOKEN` estiver presente, o arquivo usa blob privado. Sem essas credenciais, o sistema volta ao armazenamento local e informa isso em Configurações. O armazenamento remoto não foi testado ao vivo neste ambiente.

## Scripts

```bash
npm run lint
npm run typecheck
npm run test
npm run build
```

## Deploy na Vercel

O projeto está preparado para a Vercel, mas este repositório não faz o deploy automaticamente.

1. Crie o projeto na Vercel a partir deste repositório.
2. Configure `DATABASE_URL`, `AUTH_SECRET`, `AUTH_EMAIL`, `AUTH_PASSWORD`, `GEMINI_API_KEY` e `GEMINI_MODEL`.
3. Defina `DEMO_MODE=false` em produção.
4. Use o comando de build `npm run build`.
5. Execute as migrations com `npx prisma migrate deploy` no banco de produção.

O sistema de arquivos da Vercel não é persistente. Em produção, o armazenamento local de PDF não deve ser usado.

## Variáveis

Veja `.env.example`. Nenhuma chave privada deve ir para o frontend.

## Limitações atuais

- Sem credenciais do Gemini, a extração real do edital não ocorre e a trilha local fica identificada como gerada sem Gemini.
- Sem Neon, a verificação usa PostgreSQL local.
- S3 e Vercel Blob só entram em uso quando as credenciais correspondentes estão presentes. Sem elas, o armazenamento local permanece como fallback de desenvolvimento.
- E-mail, push e WhatsApp ainda não enviam mensagens; apenas a arquitetura e as preferências foram preparadas.
- O modo demonstração é desativado automaticamente quando `NODE_ENV=production`. Para ver o banner de demonstração no ambiente local, use `npm run dev`. O comando `npm start` sobe o build de produção e oculta esse modo.
