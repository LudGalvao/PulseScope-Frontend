# PulseScope Frontend

Dashboard em Next.js para o ecossistema PulseScope. Este app foi desenhado a partir do backend Spring Boot presente no diretorio pai e do fluxo descrito no `readme.md` principal.

## Fluxograma da Arquitetura

![Fluxograma da arquitetura](./docs/architecture.svg)

## O que este frontend cobre

- Busca por palavra-chave com `POST /api/searches`
- Resumo consolidado com `GET /api/dashboard/summary`
- Lista e detalhe de mencoes com `GET /api/mentions`
- Operacao de alertas com `GET /api/alerts`, `PATCH /api/alerts/{id}/status` e `DELETE /api/alerts/{id}`
- Consulta de mercado com `GET /api/market/quote`
- Historico de buscas com `GET /api/searches`

## Metodos HTTP demonstrados na interface

- `GET`: resumo, mencoes, alertas e historico
- `POST`: disparo de nova busca
- `PATCH`: alteracao de status do alerta
- `DELETE`: exclusao de alerta

## Arquitetura

O app usa Next.js App Router e expae rotas internas em `/api/*` que funcionam como proxy para o backend Spring Boot.

Isso traz duas vantagens:

1. Evita problemas de CORS no navegador.
2. Centraliza a URL do backend em uma unica variavel de ambiente.

## Estrutura principal

```text
src
  app
    api
      alerts
      dashboard
      market
      mentions
      searches
    globals.css
    layout.tsx
    page.tsx
  components
    pulse-board.tsx
  lib
    formatters.ts
    pulsescope-api.ts
    types.ts
```

## Configuracao local

Crie um arquivo `.env.local` baseado em `.env.example`:

```bash
cp .env.example .env.local
```

Valor padrao:

```env
PULSESCOPE_API_BASE_URL=http://localhost:8080
```

## Executando em desenvolvimento

1. Suba o backend na raiz do projeto:

```bash
mvn spring-boot:run -Dspring-boot.run.profiles=dev
```

2. Instale as dependencias do frontend:

```bash
npm install
```

3. Rode o app Next:

```bash
npm run dev
```

4. Abra:

```text
http://localhost:3000
```

## Observacoes

- Se a `GNEWS_API_KEY` nao estiver configurada no backend, a busca ainda funciona com mencoes fallback mockadas pelo `SearchService`.
- Se a `ALPHA_VANTAGE_API_KEY` nao estiver configurada, a area de mercado exibira a mensagem retornada pelo backend.
- O frontend foi pensado para funcionar mesmo quando o backend estiver vazio, com estados de erro e vazio para cada area.

## Docker

Este modulo possui `Dockerfile` proprio na raiz do repositorio.

### Build e execucao do container

```bash
docker build -t pulsescope-frontend .
docker run -p 3000:3000 -e PULSESCOPE_API_BASE_URL=http://host.docker.internal:8080 pulsescope-frontend
```

## APIs externas utilizadas pelo sistema

Mesmo sendo um projeto de interface, este dashboard foi desenhado para exibir dados vindos das APIs externas integradas pelo backend:

- GNews
  - Documentacao: https://docs.gnews.io/
  - Cadastro: necessario para gerar chave
  - Rota consumida pelo backend: `GET /api/v4/search`
- Alpha Vantage
  - Documentacao: https://www.alphavantage.co/documentation/
  - Cadastro: necessario para gerar chave
  - Rota consumida pelo backend: `function=GLOBAL_QUOTE`
