import type { AlertSeverity, AlertStatus, Sentiment } from "@/lib/types";

const compactFormatter = new Intl.NumberFormat("pt-BR", {
  notation: "compact",
  maximumFractionDigits: 1
});

const numberFormatter = new Intl.NumberFormat("pt-BR");

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2
});

const dateFormatter = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "medium",
  timeStyle: "short"
});

export function toNumber(value: number | string | null | undefined) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }

  return null;
}

export function formatCompactNumber(value: number | null | undefined) {
  if (value == null) {
    return "--";
  }

  return compactFormatter.format(value);
}

export function formatInteger(value: number | null | undefined) {
  if (value == null) {
    return "--";
  }

  return numberFormatter.format(value);
}

export function formatCurrency(value: number | string | null | undefined) {
  const parsed = toNumber(value);
  return parsed == null ? "--" : currencyFormatter.format(parsed);
}

export function formatScore(value: number | string | null | undefined) {
  const parsed = toNumber(value);
  return parsed == null ? "--" : parsed.toFixed(1);
}

export function formatDateTime(value: string | null | undefined) {
  if (!value) {
    return "--";
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  return dateFormatter.format(parsed);
}

export function formatSentiment(sentiment: Sentiment | null | undefined) {
  if (sentiment === "POSITIVE") {
    return "Positivo";
  }
  if (sentiment === "NEGATIVE") {
    return "Negativo";
  }
  if (sentiment === "NEUTRAL") {
    return "Neutro";
  }
  return "Sem analise";
}

export function formatSeverity(severity: AlertSeverity) {
  if (severity === "HIGH") {
    return "Alta";
  }
  if (severity === "MEDIUM") {
    return "Media";
  }
  return "Baixa";
}

export function formatAlertStatus(status: AlertStatus) {
  if (status === "ACKNOWLEDGED") {
    return "Reconhecido";
  }
  if (status === "RESOLVED") {
    return "Resolvido";
  }
  return "Aberto";
}

export function formatChange(value: string | null | undefined) {
  return value && value.trim().length > 0 ? value : "--";
}

export function dateToTimestamp(value: string | null | undefined) {
  if (!value) {
    return 0;
  }

  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}
