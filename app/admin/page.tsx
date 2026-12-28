"use client";
import { useState, type FormEvent } from "react";
import type { NationalCatalog } from "@/lib/nationalCatalog";
import {
  LockKeyhole,
  ArrowUpRight,
  LogOut,
  Plus,
  Pencil,
  ChevronLeft,
  Trophy,
  Handshake,
} from "lucide-react";
import Image from "next/image";
import "./catalog.css";
import { manage } from "./actions";

type Kind = keyof NationalCatalog;
type Selection = { kind: Kind; id: string };
const blank = "__new__";
export default function Admin() {
  const [catalog, setCatalog] = useState<NationalCatalog>();
  const [revision, setRevision] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [selection, select] = useState<Selection>();
  const sponsor = selection?.kind === "sponsors";
  const item =
    selection && catalog?.[selection.kind].find((i) => i.id === selection.id);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const value = (field: string) => String(form.get(field) ?? "").trim();
    setBusy(true);
    setMessage("");
    try {
      const password = value("password");
      form.delete("password");
      (
        event.currentTarget.elements.namedItem("password") as HTMLInputElement
      ).value = "";
      if (catalog && selection) {
        const { kind } = selection;
        const id = item?.id ?? crypto.randomUUID();
        const next = structuredClone(catalog);
        const remove = value("remove") === "on";
        if (remove && !confirm("¿Retirar esta ficha del sitio oficial?"))
          return;
        const common = {
          id,
          name: value("name"),
          description: value("description"),
        };
        if (sponsor) {
          const previous = catalog.sponsors.find((s) => s.id === id);
          if (!remove && !previous && !(form.get("image") as File)?.size) {
            setMessage("Selecciona el logo.");
            return;
          }
          const entry = {
            ...previous,
            ...common,
            website: value("website"),
            logo: previous?.logo ?? "/img/sponsors/belicona.png",
          };
          next.sponsors = remove
            ? next.sponsors.filter((s) => s.id !== id)
            : previous
              ? next.sponsors.map((s) => (s.id === id ? entry : s))
              : [...next.sponsors, entry];
        } else {
          const previous = catalog.tournaments.find((t) => t.id === id);
          type Row = NationalCatalog["tournaments"][number];
          const entry: Row = {
            ...common,
            date: value("date"),
            club: value("club"),
            location: value("location"),
            status: value("status") as Row["status"],
            genre: value("genre") as Row["genre"],
            registrationOpen: value("open") === "on",
            photos: previous?.photos ?? [],
            categories: form.getAll("category").map((c) => ({
              id:
                previous?.categories.find((row) => row.category === c)?.id ??
                id + "-" + c,
              tournamentId: id,
              category: c as Row["categories"][number]["category"],
            })),
          };
          next.tournaments = remove
            ? next.tournaments.filter((t) => t.id !== id)
            : previous
              ? next.tournaments.map((t) => (t.id === id ? entry : t))
              : [entry, ...next.tournaments];
        }
        if (remove) form.delete("image");
        form.set("revision", revision);
        form.set("catalog", JSON.stringify(next));
        form.set("kind", kind);
        form.set("id", id);
      }
      const result = await manage(password, catalog ? form : undefined);
      if (!result.catalog) {
        setMessage(result.error ?? "No se pudo publicar.");
        return;
      }
      setCatalog(result.catalog);
      setRevision(result.revision);
      select(undefined);
      setMessage(catalog ? "Cambios publicados." : "");
    } catch {
      setMessage(
        "No se pudo confirmar la operación. Revisa el tamaño de la imagen y la conexión.",
      );
    } finally {
      setBusy(false);
    }
  }
  const tournament = item && "club" in item ? item : undefined;
  const edit = (kind: Kind, id: string) => {
    setMessage("");
    select({ kind, id });
    window.scrollTo(0, 0);
  };
  const passwordField = (
    <label className="nc-password">
      {catalog ? "Confirma tu clave para publicar" : "Clave de administración"}
      <input
        required
        name="password"
        type="password"
        autoComplete="current-password"
        placeholder="Escribe tu clave"
      />
    </label>
  );
  return (
    <section className="nc">
      <div className={"nc-wrap" + (!catalog ? " nc-login" : "")}>
        <header>
          <span className="nc-over">
            <LockKeyhole size={14} /> Riviera Open · Administración
          </span>
          {catalog && (
            <button
              className="nc-ghost"
              disabled={busy}
              onClick={() => {
                setCatalog(undefined);
                select(undefined);
                setMessage("");
              }}
            >
              <LogOut size={15} /> Salir
            </button>
          )}
        </header>
        {!catalog ? (
          <form method="post" onSubmit={submit} className="nc-box">
            <h1>Sitio oficial</h1>
            <p>Gestiona los torneos y patrocinadores de Riviera Open.</p>
            {passwordField}
            <button disabled={busy} className="nc-main">
              Entrar <ArrowUpRight size={17} />
            </button>
          </form>
        ) : !selection ? (
          <>
            <h1>Sitio oficial</h1>
            <p>Publicaciones de rivieraopen.com</p>
            <div className="nc-grid">
              {(["tournaments", "sponsors"] as const).map((kind) => {
                const isCup = kind === "tournaments";
                return (
                  <article className="nc-box" key={kind}>
                    <h2>
                      {isCup ? <Trophy /> : <Handshake />}
                      {isCup ? "Torneos" : "Patrocinadores"}
                      <span>{catalog[kind].length}</span>
                    </h2>
                    {catalog[kind].map((row) => (
                      <button
                        className="nc-row"
                        key={row.id}
                        onClick={() => edit(kind, row.id)}
                      >
                        {"club" in row ? (
                          <span className="nc-date">
                            {row.date.slice(-2)}
                            <small>
                              {new Date(row.date + "T12:00:00Z").toLocaleString(
                                "es-MX",
                                { month: "short", timeZone: "UTC" },
                              )}
                            </small>
                          </span>
                        ) : (
                          <Image
                            src={row.logo}
                            alt=""
                            unoptimized
                            width={58}
                            height={58}
                          />
                        )}
                        <span>
                          <strong>{row.name}</strong>
                          <small>
                            {"club" in row
                              ? row.club + " · " + row.date.slice(0, 4)
                              : new URL(row.website).hostname}
                          </small>
                        </span>
                        <Pencil aria-label="Editar" size={16} />
                      </button>
                    ))}
                    <button
                      className="nc-main"
                      onClick={() => edit(kind, blank)}
                    >
                      <Plus size={17} />
                      {isCup ? "Nuevo torneo" : "Nuevo patrocinador"}
                    </button>
                  </article>
                );
              })}
            </div>
          </>
        ) : (
          <>
            <button
              disabled={busy}
              className="nc-ghost"
              onClick={() => {
                select(undefined);
                setMessage("");
              }}
            >
              <ChevronLeft size={16} /> Volver al catálogo
            </button>
            <h1>
              {item ? "Editar" : "Nuevo"} {sponsor ? "patrocinador" : "torneo"}
            </h1>
            <form method="post" onSubmit={submit} className="nc-box nc-edit">
              <label>
                Nombre
                <input required name="name" defaultValue={item?.name} />
              </label>
              {sponsor ? (
                <label>
                  Sitio web HTTPS
                  <input
                    type="url"
                    required
                    name="website"
                    defaultValue={item && "website" in item ? item.website : ""}
                  />
                </label>
              ) : (
                <>
                  <label>
                    Club
                    <input
                      required
                      name="club"
                      defaultValue={tournament?.club}
                    />
                  </label>
                  <label>
                    Ubicación
                    <input
                      required
                      name="location"
                      defaultValue={tournament?.location}
                    />
                  </label>
                  <label>
                    Fecha
                    <input
                      required
                      type="date"
                      name="date"
                      defaultValue={tournament?.date}
                    />
                  </label>
                  <label>
                    Modalidad{" "}
                    <select name="genre" defaultValue={tournament?.genre}>
                      <option>Open</option>
                      <option>Women</option>
                    </select>
                  </label>
                  <label>
                    Estado{" "}
                    <select name="status" defaultValue={tournament?.status}>
                      <option value="upcoming">Próximo</option>
                      <option value="in-progress">En curso</option>
                      <option value="completed">Finalizado</option>
                    </select>
                  </label>
                  <fieldset>
                    <legend>Categorías</legend>
                    {["Open", "1", "2", "3", "4", "5", "6"].map((c) => (
                      <label key={c} className="mr-3">
                        <input
                          type="checkbox"
                          name="category"
                          value={c}
                          defaultChecked={
                            tournament?.categories.some(
                              (row) => row.category === c,
                            ) ?? c === "Open"
                          }
                        />{" "}
                        {c}
                      </label>
                    ))}
                  </fieldset>
                  <label>
                    <input
                      type="checkbox"
                      name="open"
                      defaultChecked={tournament?.registrationOpen}
                    />{" "}
                    Inscripciones abiertas
                  </label>
                </>
              )}
              <label>
                Descripción
                <textarea
                  className="block w-full rounded border p-2"
                  name="description"
                  defaultValue={item?.description}
                />
              </label>
              <label>
                {sponsor ? "Logo" : "Foto"} · JPG, PNG o WebP hasta 800 KB
                <input
                  type="file"
                  name="image"
                  accept="image/png,image/jpeg,image/webp"
                />
              </label>

              {item && (
                <label>
                  <input type="checkbox" name="remove" /> Retirar esta ficha al
                  publicar
                </label>
              )}
              {passwordField}
              <div className="nc-actions">
                <button
                  className="nc-ghost"
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    select(undefined);
                    setMessage("");
                  }}
                >
                  Cancelar
                </button>
                <button disabled={busy} className="nc-main">
                  Publicar cambios
                </button>
              </div>
            </form>
          </>
        )}
        <p role="status">{busy ? "Procesando…" : message}</p>
      </div>
    </section>
  );
}
