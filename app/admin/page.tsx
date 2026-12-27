"use client";
import { useState, useRef, type FormEvent } from "react";
import type { NationalCatalog } from "@/lib/nationalCatalog";
import { manage } from "./actions";

type Kind = keyof NationalCatalog;
type Selection = { kind: Kind; id: string };
const blank = "__new__";
export default function Admin() {
  const secret = useRef("");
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
      if (!catalog) secret.current = value("password");
      else if (selection) {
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
            categories: form
              .getAll("category")
              .map((c) => ({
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
      const result = await manage(secret.current, catalog ? form : undefined);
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
  return (
    <section className="mx-auto max-w-2xl px-5 pt-36 pb-24 text-white">
      <h1 className="text-3xl font-bold">Sitio oficial</h1>
      <p className="my-4 text-zinc-300">
        Torneos y patrocinadores · Riviera Open
      </p>
      {!catalog ? (
        <form onSubmit={submit}>
          <label>
            Clave de administración
            <input
              required
              className="my-3 block w-full rounded border border-zinc-600 p-3"
              name="password"
              type="password"
              autoComplete="current-password"
            />
          </label>
          <button
            disabled={busy}
            className="rounded bg-white px-5 py-3 text-black"
          >
            Entrar
          </button>
        </form>
      ) : (
        <>
          <button
            className="underline"
            disabled={busy}
            onClick={() => {
              secret.current = "";
              setCatalog(undefined);
              select(undefined);
              setMessage("");
            }}
          >
            Salir
          </button>
          {!selection ? (
            (["tournaments", "sponsors"] as const).map((kind) => (
              <section className="my-8" key={kind}>
                <h2 className="mb-3 text-xl font-bold">
                  {kind === "sponsors" ? "Patrocinadores" : "Torneos"}
                </h2>
                {catalog[kind].map((row) => (
                  <button
                    key={row.id}
                    className="block w-full border-t border-zinc-700 py-4 text-left"
                    onClick={() => select({ kind, id: row.id })}
                  >
                    {row.name} {"club" in row ? "· " + row.club : ""}{" "}
                    <span className="text-zinc-400">· Editar</span>
                  </button>
                ))}
                <button
                  className="rounded border px-4 py-2"
                  onClick={() => select({ kind, id: blank })}
                >
                  {kind === "sponsors"
                    ? "+ Nuevo patrocinador"
                    : "+ Nuevo torneo"}
                </button>
              </section>
            ))
          ) : (
            <form
              onSubmit={submit}
              className="mt-6 grid gap-4 [&_input:not([type=checkbox])]:block [&_input:not([type=checkbox])]:w-full [&_input]:rounded [&_input]:border [&_input]:border-zinc-600 [&_input]:p-2 [&_select]:bg-zinc-900 [&_select]:p-2"
            >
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
              <button
                disabled={busy}
                className="rounded bg-white p-3 text-black"
              >
                Publicar cambios
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  select(undefined);
                  setMessage("");
                }}
              >
                Cancelar
              </button>
            </form>
          )}
        </>
      )}
      <p role="status" className="my-4">
        {busy ? "Procesando…" : message}
      </p>
    </section>
  );
}
