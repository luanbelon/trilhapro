# Tarefas do TrilhaPro

## Etapa 1 — Fundação
- [x] Next.js, TypeScript, Tailwind, layout e tema
- [x] Prisma e PostgreSQL
- [x] Autenticação simples
- [x] Menu, cabeçalho e dashboard
- [x] Seed de demonstração

## Etapa 2 — Editais
- [x] Upload de PDF e armazenamento privado
- [x] Hash e detecção de duplicidade
- [x] Processamento assíncrono persistido
- [ ] Extração estruturada com Gemini
- [x] Página da análise do concurso

## Etapa 3 — Concursos e alertas
- [x] Decisão de participação
- [x] Seleção de cargo
- [x] Arquivo e restauração
- [x] Controle de inscrição
- [x] Calendário e alertas automáticos

## Etapa 4 — Trilhas
- [x] Disponibilidade e viabilidade
- [ ] Geração da trilha
- [x] Disciplinas, módulos e tópicos
- [x] Edital verticalizado e cobertura

## Etapa 5 — Estudo
- [x] Cronograma
- [x] Timer persistente
- [x] Notas e registro de questões
- [x] Revisões espaçadas
- [x] Estatísticas

## Etapa 6 — Finalização
- [x] Responsividade e PWA
- [x] Testes, lint, typecheck e build
- [x] Documentação

A extração com Gemini e a geração da trilha pelo Gemini permanecem desmarcadas porque `GEMINI_API_KEY` não está configurada neste ambiente. O código usa o Gemini quando a chave existe; sem a chave, a análise real não é simulada e a trilha local fica identificada como gerada sem Gemini.

O armazenamento local foi verificado. Os drivers S3 e Vercel Blob estão implementados, mas não foram testados ao vivo porque as credenciais remotas não estão presentes.
