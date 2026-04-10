"use client";

import { useDeferredValue, useEffect, useState } from "react";
import {
  dateToTimestamp,
  formatAlertStatus,
  formatChange,
  formatCompactNumber,
  formatCurrency,
  formatDateTime,
  formatInteger,
  formatScore,
  formatSentiment,
  formatSeverity,
  toNumber
} from "@/lib/formatters";
import type {
  AlertItem,
  AlertStatus,
  DashboardSummary,
  MarketQuote,
  Mention,
  SearchHistoryEntry,
  SearchResponse,
  Sentiment
} from "@/lib/types";

interface ApiErrorPayload {
  message?: string;
}

function isErrorPayload(value: unknown): value is ApiErrorPayload {
  return typeof value === "object" && value !== null;
}

async function requestJson<T>(input: string, init?: RequestInit) {
  const response = await fetch(input, {
    ...init,
    headers: {
      Accept: "application/json",
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...(init?.headers ?? {})
    },
    cache: "no-store"
  });

  const text = await response.text();
  const payload = text ? parseJson(text) : null;

  if (!response.ok) {
    if (typeof payload === "string") {
      throw new Error(payload);
    }

    if (isErrorPayload(payload) && typeof payload.message === "string") {
      throw new Error(payload.message);
    }

    throw new Error(`Falha ao consultar ${input}.`);
  }

  return payload as T;
}

function parseJson(text: string) {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Ocorreu um erro inesperado.";
}

function sortMentions(items: Mention[]) {
  return [...items].sort(
    (left, right) => dateToTimestamp(right.publishedAt) - dateToTimestamp(left.publishedAt)
  );
}

function sortAlerts(items: AlertItem[]) {
  return [...items].sort(
    (left, right) => dateToTimestamp(right.createdAt) - dateToTimestamp(left.createdAt)
  );
}

function sortHistory(items: SearchHistoryEntry[]) {
  return [...items].sort(
    (left, right) => dateToTimestamp(right.searchedAt) - dateToTimestamp(left.searchedAt)
  );
}

function sentimentTone(sentiment: Sentiment | null | undefined) {
  if (sentiment === "POSITIVE") {
    return "tone-positive";
  }
  if (sentiment === "NEGATIVE") {
    return "tone-negative";
  }
  return "tone-neutral";
}

function severityTone(severity: AlertItem["severity"]) {
  if (severity === "HIGH") {
    return "tone-high";
  }
  if (severity === "MEDIUM") {
    return "tone-medium";
  }
  return "tone-low";
}

function alertTone(status: AlertStatus) {
  if (status === "OPEN") {
    return "tone-open";
  }
  if (status === "RESOLVED") {
    return "tone-resolved";
  }
  return "tone-acknowledged";
}

function EmptyState(props: { title: string; text: string }) {
  return (
    <div className="empty-state">
      <h3 className="empty-title">{props.title}</h3>
      <p className="empty-text">{props.text}</p>
    </div>
  );
}

export function PulseBoard() {
  const mentionsPerPage = 5;
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [mentions, setMentions] = useState<Mention[]>([]);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [history, setHistory] = useState<SearchHistoryEntry[]>([]);
  const [marketQuote, setMarketQuote] = useState<MarketQuote | null>(null);
  const [lastSearch, setLastSearch] = useState<SearchResponse | null>(null);
  const [selectedMentionId, setSelectedMentionId] = useState<number | null>(null);
  const [keyword, setKeyword] = useState("nike");
  const [ticker, setTicker] = useState("AAPL");
  const [mentionFilter, setMentionFilter] = useState("");
  const [mentionPage, setMentionPage] = useState(1);
  const [panelError, setPanelError] = useState<string | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [marketError, setMarketError] = useState<string | null>(null);
  const [alertError, setAlertError] = useState<string | null>(null);
  const [isBooting, setIsBooting] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [isLoadingMarket, setIsLoadingMarket] = useState(false);
  const [updatingAlertId, setUpdatingAlertId] = useState<number | null>(null);
  const [deletingAlertId, setDeletingAlertId] = useState<number | null>(null);

  const deferredMentionFilter = useDeferredValue(mentionFilter);

  async function loadDashboardData(mode: "boot" | "refresh" = "refresh") {
    if (mode === "boot") {
      setIsBooting(true);
    } else {
      setIsRefreshing(true);
    }

    setPanelError(null);

    try {
      const [nextSummary, nextMentions, nextAlerts, nextHistory] = await Promise.all([
        requestJson<DashboardSummary>("/api/dashboard/summary"),
        requestJson<Mention[]>("/api/mentions"),
        requestJson<AlertItem[]>("/api/alerts"),
        requestJson<SearchHistoryEntry[]>("/api/searches")
      ]);

      const orderedMentions = sortMentions(nextMentions);
      setSummary(nextSummary);
      setMentions(orderedMentions);
      setAlerts(sortAlerts(nextAlerts));
      setHistory(sortHistory(nextHistory));

      if (orderedMentions.length > 0) {
        setSelectedMentionId((current) => {
          if (current && orderedMentions.some((mention) => mention.id === current)) {
            return current;
          }
          return orderedMentions[0].id;
        });
      }
    } catch (error) {
      setPanelError(getErrorMessage(error));
    } finally {
      setIsBooting(false);
      setIsRefreshing(false);
    }
  }

  useEffect(() => {
    void loadDashboardData("boot");
  }, []);

  useEffect(() => {
    setMentionPage(1);
  }, [deferredMentionFilter, mentions.length]);

  const filteredMentions = mentions.filter((mention) => {
    if (!deferredMentionFilter.trim()) {
      return true;
    }

    const haystack = [
      mention.title,
      mention.content,
      mention.source,
      mention.keyword,
      mention.author
    ]
      .join(" ")
      .toLowerCase();

    return haystack.includes(deferredMentionFilter.trim().toLowerCase());
  });

  const totalMentionPages = Math.max(
    1,
    Math.ceil(filteredMentions.length / mentionsPerPage)
  );
  const currentMentionPage = Math.min(mentionPage, totalMentionPages);
  const mentionStartIndex = (currentMentionPage - 1) * mentionsPerPage;
  const paginatedMentions = filteredMentions.slice(
    mentionStartIndex,
    mentionStartIndex + mentionsPerPage
  );

  const activeMention =
    paginatedMentions.find((mention) => mention.id === selectedMentionId) ??
    paginatedMentions[0] ??
    null;

  const totalAnalysed =
    (summary?.positiveMentions ?? 0) +
    (summary?.neutralMentions ?? 0) +
    (summary?.negativeMentions ?? 0);
  const coverage =
    summary && summary.totalMentions > 0
      ? Math.round((totalAnalysed / summary.totalMentions) * 100)
      : 0;

  const totalScore = mentions.reduce((accumulator, mention) => {
    const score = toNumber(mention.reputationScore);
    return score == null ? accumulator : accumulator + score;
  }, 0);

  const scoreCount = mentions.reduce((accumulator, mention) => {
    return toNumber(mention.reputationScore) == null ? accumulator : accumulator + 1;
  }, 0);

  const averageScore = scoreCount > 0 ? totalScore / scoreCount : null;
  const openAlerts = alerts.filter((alert) => alert.status === "OPEN").length;

  async function handleSearchSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedKeyword = keyword.trim();
    if (trimmedKeyword.length < 2) {
      setSearchError("Use pelo menos 2 caracteres para iniciar uma busca.");
      return;
    }

    setIsSearching(true);
    setSearchError(null);

    try {
      const response = await requestJson<SearchResponse>("/api/searches", {
        method: "POST",
        body: JSON.stringify({ keyword: trimmedKeyword })
      });

      setLastSearch(response);
      if (response.mentions[0]) {
        setSelectedMentionId(response.mentions[0].id);
      }

      await loadDashboardData();
    } catch (error) {
      setSearchError(getErrorMessage(error));
    } finally {
      setIsSearching(false);
    }
  }

  async function handleMarketSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedTicker = ticker.trim().toUpperCase();
    if (!trimmedTicker) {
      setMarketError("Informe um ticker para consultar o mercado.");
      return;
    }

    setIsLoadingMarket(true);
    setMarketError(null);

    try {
      const quote = await requestJson<MarketQuote>(
        `/api/market/quote?symbol=${encodeURIComponent(trimmedTicker)}`
      );

      setTicker(trimmedTicker);
      setMarketQuote(quote);
    } catch (error) {
      setMarketError(getErrorMessage(error));
    } finally {
      setIsLoadingMarket(false);
    }
  }

  async function handleAlertStatusChange(id: number, status: AlertStatus) {
    setUpdatingAlertId(id);
    setAlertError(null);

    try {
      await requestJson<AlertItem>(`/api/alerts/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status })
      });

      await loadDashboardData();
    } catch (error) {
      setAlertError(getErrorMessage(error));
    } finally {
      setUpdatingAlertId(null);
    }
  }

  async function handleAlertDelete(id: number) {
    setDeletingAlertId(id);
    setAlertError(null);

    try {
      await requestJson<null>(`/api/alerts/${id}`, {
        method: "DELETE"
      });

      await loadDashboardData();
    } catch (error) {
      setAlertError(getErrorMessage(error));
    } finally {
      setDeletingAlertId(null);
    }
  }

  function shareFor(value: number) {
    if (totalAnalysed === 0) {
      return 0;
    }

    return Math.round((value / totalAnalysed) * 100);
  }

  const lastKeyword = lastSearch?.keyword ?? history[0]?.keyword ?? "sua marca";
  const demoMentionsCount = mentions.filter((mention) => mention.source === "mock-source").length;
  const isDemoMode = demoMentionsCount > 0;
  const lastSearchIsDemo =
    lastSearch?.mentions.some((mention) => mention.source === "mock-source") ?? false;
  const marketNeedsSetup =
    marketError?.toLowerCase().includes("alpha vantage") ||
    marketError?.toLowerCase().includes("api key") ||
    false;

  return (
    <main className="page-shell">
      <div className="page-frame">
        <section className="hero-panel">
          <div className="hero-grid">
            <div className="hero-copy">
              <span className="eyebrow">
                {panelError ? "Conexao instavel" : "Painel conectado ao backend"}
              </span>
              <img
                className="brand-mark"
                src="/pulsescope-mark.svg"
                alt="Marca PulseScope"
              />
              <h1 className="hero-title">
                Reputacao digital em <span>movimento real</span>.
              </h1>

              <div className="hero-actions">
                <button
                  className="button"
                  type="button"
                  onClick={() => void loadDashboardData()}
                  disabled={isRefreshing || isBooting}
                >
                  {isRefreshing || isBooting ? "Atualizando..." : "Atualizar snapshot"}
                </button>
                <span className={`status-pill ${panelError ? "tone-open" : "tone-resolved"}`}>
                  {panelError ? "Backend indisponivel" : "Backend sincronizado"}
                </span>
              </div>

              <form className="action-form" onSubmit={handleSearchSubmit}>
                <div className="form-grid">
                  <div className="field">
                    <label htmlFor="keyword-input">Buscar palavra-chave</label>
                    <input
                      id="keyword-input"
                      name="keyword"
                      placeholder="ex.: nike, coca-cola, apple"
                      value={keyword}
                      onChange={(event) => setKeyword(event.target.value)}
                    />
                  </div>
                  <button className="button" type="submit" disabled={isSearching}>
                    {isSearching ? "Buscando..." : "Disparar busca"}
                  </button>
                </div>
                {searchError ? (
                  <div className="signal-banner">
                    <strong>Busca bloqueada</strong>
                    <span>{searchError}</span>
                  </div>
                ) : (
                  <p className="helper-text">
                    A busca chama <code>POST /api/searches</code>, persiste mencoes e
                    atualiza o historico. Sem <code>GNEWS_API_KEY</code>, o backend entra
                    em modo demonstracao com dados simulados mais ricos.
                  </p>
                )}
              </form>
            </div>

            <aside className="hero-card">
              <span className="eyebrow">Radar principal</span>
              <h2>Ultima cadencia monitorada</h2>
              <p>
                O termo mais recente no historico e <strong>{lastKeyword}</strong>. A
                tela combina sentimento, score medio, operacao de alertas e consulta
                manual por ticker sem depender de CORS no navegador.
              </p>

              <div className="radar-stack">
                <div className="mini-card">
                  <p className="mini-title">Cobertura de analise</p>
                  <p className="mini-value">{coverage}%</p>
                  <p className="mini-copy">
                    {formatInteger(totalAnalysed)} itens com sentimento identificado.
                  </p>
                </div>
                <div className="mini-card">
                  <p className="mini-title">Score medio</p>
                  <p className="mini-value">{formatScore(averageScore)}</p>
                  <p className="mini-copy">
                    Media das reputacoes armazenadas em <code>analysis_results</code>.
                  </p>
                </div>
                <div className="mini-card">
                  <p className="mini-title">Alertas abertos</p>
                  <p className="mini-value">{formatCompactNumber(openAlerts)}</p>
                  <p className="mini-copy">
                    Atualize o status para acknowledged ou resolved no mesmo painel.
                  </p>
                </div>
              </div>
            </aside>
          </div>
        </section>

        {panelError ? (
          <div className="signal-banner">
            <strong>Backend nao respondeu.</strong>
            <span>{panelError}</span>
          </div>
        ) : null}

        {!panelError && isDemoMode ? (
          <div className="signal-banner">
            <strong>Modo demonstracao ativo</strong>
            <span>
              O backend esta respondendo normalmente, mas parte das mencoes veio do
              fallback local porque a integracao externa nao esta configurada. Isso e
              esperado em ambiente dev.
            </span>
          </div>
        ) : null}

        <section className="panel">
          <div className="panel-header">
            <span className="eyebrow">Resumo</span>
            <div className="section-header">
              <div>
                <h2 className="panel-title">Leitura consolidada do sistema</h2>
                <p className="panel-subtitle">
                  O dashboard foi alinhado ao backend real: <code>GET /api/dashboard/summary</code>{" "}
                  concentra volume de mencoes, sentimentos e alertas abertos.
                </p>
              </div>
            </div>
          </div>

          <div className="kpi-grid">
            <article className="kpi-card">
              <p className="kpi-label">Mencoes</p>
              <p className="kpi-value">{formatCompactNumber(summary?.totalMentions)}</p>
              <p className="kpi-meta">Persistidas em mentions</p>
            </article>
            <article className="kpi-card">
              <p className="kpi-label">Positivas</p>
              <p className="kpi-value">{formatCompactNumber(summary?.positiveMentions)}</p>
              <p className="kpi-meta">Sinais favoraveis detectados</p>
            </article>
            <article className="kpi-card">
              <p className="kpi-label">Neutras</p>
              <p className="kpi-value">{formatCompactNumber(summary?.neutralMentions)}</p>
              <p className="kpi-meta">Cobertura sem polarizacao forte</p>
            </article>
            <article className="kpi-card">
              <p className="kpi-label">Negativas</p>
              <p className="kpi-value">{formatCompactNumber(summary?.negativeMentions)}</p>
              <p className="kpi-meta">Casos que merecem leitura imediata</p>
            </article>
          </div>
        </section>

        <section className="panel">
          <div className="panel-header">
            <span className="eyebrow">Sentimento e mercado</span>
            <h2 className="panel-title">Pulso editorial e monitor de ticker</h2>
            <p className="panel-subtitle">
              A distribuicao de sentimento vem do banco; a consulta de mercado usa o
              endpoint <code>GET /api/market/quote</code> quando a Alpha Vantage estiver configurada.
            </p>
          </div>

          <div className="dual-grid">
            <div className="track-list">
              <div className="track-row">
                <div className="track-head">
                  <span>Positivo</span>
                  <span>{shareFor(summary?.positiveMentions ?? 0)}%</span>
                </div>
                <div className="track">
                  <span
                    className="tone-positive track-fill"
                    style={{ width: `${shareFor(summary?.positiveMentions ?? 0)}%` }}
                  />
                </div>
              </div>
              <div className="track-row">
                <div className="track-head">
                  <span>Neutro</span>
                  <span>{shareFor(summary?.neutralMentions ?? 0)}%</span>
                </div>
                <div className="track">
                  <span
                    className="tone-neutral track-fill"
                    style={{ width: `${shareFor(summary?.neutralMentions ?? 0)}%` }}
                  />
                </div>
              </div>
              <div className="track-row">
                <div className="track-head">
                  <span>Negativo</span>
                  <span>{shareFor(summary?.negativeMentions ?? 0)}%</span>
                </div>
                <div className="track">
                  <span
                    className="tone-negative track-fill"
                    style={{ width: `${shareFor(summary?.negativeMentions ?? 0)}%` }}
                  />
                </div>
              </div>

              <div className="split-note">
                <span>
                  {isBooting ? "Carregando painel..." : `${formatInteger(mentions.length)} mencoes carregadas no frontend`}
                </span>
                <span>{coverage}% de cobertura analisada</span>
              </div>
            </div>

            <div className="mini-card">
              <form className="action-form" onSubmit={handleMarketSubmit}>
                <div className="field">
                  <label htmlFor="ticker-input">Consultar ticker</label>
                  <input
                    id="ticker-input"
                    name="ticker"
                    placeholder="AAPL"
                    value={ticker}
                    onChange={(event) => setTicker(event.target.value.toUpperCase())}
                  />
                </div>
                <button className="button" type="submit" disabled={isLoadingMarket}>
                  {isLoadingMarket ? "Consultando..." : "Buscar cotacao"}
                </button>
              </form>

              {marketError ? (
                <div className="signal-banner">
                  <strong>Mercado indisponivel</strong>
                  <span>{marketError}</span>
                </div>
              ) : null}

              {marketNeedsSetup ? (
                <p className="mini-copy">
                  Para habilitar cotacoes reais, configure <code>ALPHA_VANTAGE_API_KEY</code>{" "}
                  no backend e reinicie o Spring Boot.
                </p>
              ) : marketQuote ? (
                <div className="market-grid">
                  <div>
                    <p className="mini-title">Ticker</p>
                    <p className="mini-value">{marketQuote.symbol}</p>
                  </div>
                  <div className="quote-grid">
                    <div className="mini-card">
                      <p className="mini-title">Preco</p>
                      <p className="mini-value">{formatCurrency(marketQuote.price)}</p>
                    </div>
                    <div className="mini-card">
                      <p className="mini-title">Variacao</p>
                      <p className="mini-value">{formatChange(marketQuote.changePercent)}</p>
                    </div>
                    <div className="mini-card">
                      <p className="mini-title">Volume</p>
                      <p className="mini-value">{formatInteger(marketQuote.volume)}</p>
                    </div>
                    <div className="mini-card">
                      <p className="mini-title">Fechamento anterior</p>
                      <p className="mini-value">
                        {formatCurrency(marketQuote.previousClose)}
                      </p>
                    </div>
                  </div>
                  <div className="quote-metrics">
                    <span>Abertura {formatCurrency(marketQuote.open)}</span>
                    <span>Maxima {formatCurrency(marketQuote.high)}</span>
                    <span>Minima {formatCurrency(marketQuote.low)}</span>
                    <span>Ultimo dia {marketQuote.latestTradingDay ?? "--"}</span>
                  </div>
                </div>
              ) : (
                <p className="mini-copy">
                  Consulte um ticker para preencher o painel. Se a chave da Alpha Vantage
                  nao estiver configurada no backend, a resposta de servico sera exibida aqui.
                </p>
              )}
            </div>
          </div>
        </section>

        <section className="panel">
          <div className="panel-header">
            <span className="eyebrow">Mencoes</span>
            <h2 className="panel-title">Lista viva de mencoes persistidas</h2>
            <p className="panel-subtitle">
              O backend salva resultados da busca em <code>mentions</code> e
              {" "}<code>analysis_results</code>. Aqui voce navega pelas entradas e abre um
              painel de detalhe sem sair da tela.
            </p>
          </div>

          {isDemoMode ? (
            <div className="signal-banner">
              <strong>Leitura demonstrativa</strong>
              <span>
                As entradas com fonte <code>mock-source</code> foram geradas pelo backend
                para manter sentimento, score e alertas navegaveis mesmo sem API externa.
              </span>
            </div>
          ) : null}

          <div className="form-grid">
            <div className="field">
              <label htmlFor="mention-filter">Filtrar mencoes locais</label>
              <input
                id="mention-filter"
                placeholder="Titulo, fonte, autor ou palavra-chave"
                value={mentionFilter}
                onChange={(event) => setMentionFilter(event.target.value)}
              />
            </div>
          </div>

          <div className="mentions-layout">
            <div className="mention-list">
              {filteredMentions.length === 0 ? (
                <EmptyState
                  title="Nenhuma mencao encontrada"
                  text="Execute uma nova busca ou limpe o filtro para voltar a ver os registros persistidos."
                />
              ) : (
                paginatedMentions.map((mention) => {
                  const isActive = activeMention?.id === mention.id;

                  return (
                    <button
                      key={mention.id}
                      type="button"
                      className={`mention-item${isActive ? " is-active" : ""}`}
                      onClick={() => setSelectedMentionId(mention.id)}
                    >
                      <div className="pill-row">
                        <span className={`status-pill ${sentimentTone(mention.sentiment)}`}>
                          {formatSentiment(mention.sentiment)}
                        </span>
                        {mention.trending ? (
                          <span className="status-pill tone-medium">Trending</span>
                        ) : null}
                      </div>
                      <h3 className="mention-title">{mention.title}</h3>
                      <p className="meta-text">{mention.content}</p>
                      <div className="meta-row">
                        <span>{mention.source}</span>
                        <span>{mention.author}</span>
                        <span>{formatDateTime(mention.publishedAt)}</span>
                      </div>
                    </button>
                  );
                })
              )}

              {filteredMentions.length > 0 ? (
                <div className="pagination-bar">
                  <span className="pagination-meta">
                    Mostrando {mentionStartIndex + 1} a{" "}
                    {Math.min(mentionStartIndex + mentionsPerPage, filteredMentions.length)} de{" "}
                    {filteredMentions.length} noticias
                  </span>
                  <div className="pagination-actions">
                    <button
                      className="button-muted"
                      type="button"
                      onClick={() =>
                        setMentionPage((current) => Math.max(1, current - 1))
                      }
                      disabled={currentMentionPage === 1}
                    >
                      Anterior
                    </button>
                    <span className="pagination-meta">
                      Pagina {currentMentionPage} de {totalMentionPages}
                    </span>
                    <button
                      className="button-muted"
                      type="button"
                      onClick={() =>
                        setMentionPage((current) =>
                          Math.min(totalMentionPages, current + 1)
                        )
                      }
                      disabled={currentMentionPage === totalMentionPages}
                    >
                      Proxima
                    </button>
                  </div>
                </div>
              ) : null}
            </div>

            {activeMention ? (
              <article className="detail-card">
                <span className={`status-pill ${sentimentTone(activeMention.sentiment)}`}>
                  {formatSentiment(activeMention.sentiment)}
                </span>
                <div>
                  <h3>{activeMention.title}</h3>
                  <p className="meta-text">
                    {activeMention.source} por {activeMention.author}
                  </p>
                </div>
                <p>{activeMention.content}</p>
                <div className="detail-stats">
                  <div className="detail-stat">
                    Palavra-chave
                    <strong>{activeMention.keyword}</strong>
                  </div>
                  <div className="detail-stat">
                    Score
                    <strong>{formatScore(activeMention.reputationScore)}</strong>
                  </div>
                  <div className="detail-stat">
                    Coletado em
                    <strong>{formatDateTime(activeMention.collectedAt)}</strong>
                  </div>
                </div>
                {activeMention.sourceUrl ? (
                  <a href={activeMention.sourceUrl} target="_blank" rel="noreferrer">
                    Abrir fonte original
                  </a>
                ) : null}
              </article>
            ) : (
              <EmptyState
                title="Selecione uma mencao"
                text="Quando houver itens persistidos, o painel lateral mostra conteudo, score e origem."
              />
            )}
          </div>
        </section>

        <section className="dual-grid">
          <div className="panel">
            <div className="panel-header">
              <span className="eyebrow">Alertas</span>
              <h2 className="panel-title">Orquestracao de alertas</h2>
              <p className="panel-subtitle">
                Os alertas sao lidos via <code>GET /api/alerts</code> e atualizados por{" "}
                <code>PATCH /api/alerts/:id/status</code> ou removidos por{" "}
                <code>DELETE /api/alerts/:id</code>.
              </p>
            </div>

            {alertError ? (
              <div className="signal-banner">
                <strong>Atualizacao falhou</strong>
                <span>{alertError}</span>
              </div>
            ) : null}

            <div className="alert-list">
              {alerts.length === 0 ? (
                <EmptyState
                  title="Sem alertas registrados"
                  text="Quando o backend gerar alertas, eles aparecerao aqui com severidade e status."
                />
              ) : (
                alerts.map((alert) => (
                  <article key={alert.id} className="alert-item">
                    <div className="pill-row">
                      <span className={`status-pill ${severityTone(alert.severity)}`}>
                        {formatSeverity(alert.severity)}
                      </span>
                      <span className={`status-pill ${alertTone(alert.status)}`}>
                        {formatAlertStatus(alert.status)}
                      </span>
                    </div>
                    <h3 className="alert-title">{alert.title}</h3>
                    <p className="alert-copy">{alert.description}</p>
                    <div className="inline-actions">
                      <label className="inline-label" htmlFor={`alert-${alert.id}`}>
                        Atualizar status
                      </label>
                      <select
                        id={`alert-${alert.id}`}
                        value={alert.status}
                        disabled={updatingAlertId === alert.id}
                        onChange={(event) =>
                          void handleAlertStatusChange(
                            alert.id,
                            event.target.value as AlertStatus
                          )
                        }
                      >
                        <option value="OPEN">OPEN</option>
                        <option value="ACKNOWLEDGED">ACKNOWLEDGED</option>
                        <option value="RESOLVED">RESOLVED</option>
                      </select>
                      <button
                        className="button-muted"
                        type="button"
                        onClick={() => void handleAlertDelete(alert.id)}
                        disabled={deletingAlertId === alert.id}
                      >
                        {deletingAlertId === alert.id ? "Excluindo..." : "Excluir"}
                      </button>
                    </div>
                    <div className="history-meta">
                      <span>Criado em {formatDateTime(alert.createdAt)}</span>
                    </div>
                  </article>
                ))
              )}
            </div>
          </div>

          <div className="panel">
            <div className="panel-header">
              <span className="eyebrow">Historico</span>
              <h2 className="panel-title">Rastro de buscas</h2>
              <p className="panel-subtitle">
                O endpoint <code>GET /api/searches</code> devolve o historico persistido
                pela API principal. Ele alimenta a navegacao editorial e o contexto do dashboard.
              </p>
            </div>

            {lastSearch ? (
              <div className="signal-banner">
                <strong>Ultima busca executada agora</strong>
                <span>
                  {lastSearch.keyword} retornou {lastSearch.resultsFound} resultado(s) em{" "}
                  {formatDateTime(lastSearch.searchedAt)}.
                  {lastSearchIsDemo
                    ? " Os resultados desta busca estao em modo demonstracao."
                    : ""}
                </span>
              </div>
            ) : null}

            <div className="history-list">
              {history.length === 0 ? (
                <EmptyState
                  title="Nenhuma busca registrada"
                  text="Use o formulario principal para criar o primeiro evento em search_history."
                />
              ) : (
                history.map((entry) => (
                  <article key={entry.id} className="history-item">
                    <h3 className="history-title">{entry.keyword}</h3>
                    <div className="history-meta">
                      <span>{entry.resultsFound} resultado(s)</span>
                      <span>{formatDateTime(entry.searchedAt)}</span>
                    </div>
                  </article>
                ))
              )}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
