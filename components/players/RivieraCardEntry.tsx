"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { useLocale } from "@/lib/contexts/LocaleContext";

const app = "https://appriviera.rivieraopen.com";
const title = "Riviera Privileges";
const copy = {
  es: {
    subtitle: "Tu identidad deportiva digital.",
    enter: "Ingresar a Mi Espacio",
    retry: "Reintentar consulta de Riviera Privileges",
    loading: "Consultando credencial…",
    restricted: "El servicio está en pausa. Inténtalo más tarde.",
  },
  en: {
    subtitle: "Your digital sports identity.",
    enter: "Go to My Space",
    retry: "Retry Riviera Privileges check",
    loading: "Checking credentials…",
    restricted: "The service is temporarily unavailable. Try again later.",
  },
};

type Access = "loading" | "issued" | "new" | "restricted" | "offline";

export function RivieraCardEntry({ id }: { id?: string | null }) {
  const rid = id?.trim().toUpperCase() ?? "";
  if (!/^RIV-[0-9]{8}$/.test(rid)) return null;
  return <CardStatus key={rid} rid={rid} />;
}

function CardStatus({ rid }: { rid: string }) {
  const [access, setAccess] = useState<Access>("loading");
  const [attempt, retry] = useState(0);

  useEffect(() => {
    let current: AbortController | undefined;
    let timer: number;
    function refresh() {
      if (document.hidden) return;
      current?.abort();
      window.clearTimeout(timer);
      const request = new AbortController();
      current = request;
      timer = window.setTimeout(() => request.abort(), 12000);
      fetch(app + "/api/wallet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "omit",
        cache: "no-store",
        redirect: "error",
        referrerPolicy: "no-referrer",
        body: JSON.stringify({ action: "status", rivieraId: rid }),
        signal: request.signal,
      })
        .then(async (response) => {
          if (response.status === 403 || response.status === 404)
            return "restricted" as const;
          if (!response.ok) throw Error();
          const data = await response.json();
          if (typeof data?.active !== "boolean") throw Error();
          return data.active ? ("issued" as const) : ("new" as const);
        })
        .then((result) => {
          if (request === current) setAccess(result);
        })
        .catch(() => {
          if (request === current) setAccess("offline");
        })
        .finally(() => {
          if (request === current) window.clearTimeout(timer);
        });
    }
    function restore(event: PageTransitionEvent) {
      if (event.persisted) refresh();
    }
    refresh();
    window.addEventListener("pageshow", restore);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      current?.abort();
      current = undefined;
      window.clearTimeout(timer);
      window.removeEventListener("pageshow", restore);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [rid, attempt]);

  const { locale } = useLocale();
  const text = copy[locale];
  const button =
    "flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-white px-3 py-3 text-center text-sm font-semibold text-black transition hover:bg-neutral-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white";
  return (
    <section
      aria-label={title}
      className="space-y-3 rounded-2xl border border-white/15 bg-neutral-900 p-4 text-left text-white"
    >
      <div className="flex items-center gap-3">
        <Image
          src="/img/riviera-card-mark.png"
          alt="Riviera Open"
          width={36}
          height={36}
          unoptimized
        />
        <div>
          <h2 className="text-base font-semibold tracking-tight">
            {title}
          </h2>
          <p className="text-xs text-neutral-300">
            {text.subtitle}
          </p>
        </div>
      </div>
      {access === "offline" ? (
        <button
          type="button"
          className={button}
          onClick={() => {
            setAccess("loading");
            retry((n) => n + 1);
          }}
        >
          {text.retry}
        </button>
      ) : access === "new" || access === "issued" ? (
        <a
          className={button}
          href={app + "/mi-riviera-card/" + rid}
          referrerPolicy="no-referrer"
        >
          {text.enter}
          <ArrowRight size={17} aria-hidden />
        </a>
      ) : (
        <button
          disabled
          type="button"
          className={button + " disabled:opacity-60"}
        >
          {access === "loading" ? text.loading : text.enter}
        </button>
      )}
      {access === "restricted" && (
        <p className="text-center text-xs text-neutral-300">
          {text.restricted}
        </p>
      )}
    </section>
  );
}
