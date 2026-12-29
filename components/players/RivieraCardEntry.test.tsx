import "@testing-library/jest-dom";
import { render, screen } from "@testing-library/react";
import CanonicalPlayerPage from "@/app/player/[rivieraId]/page";
import { getJugadorPublico } from "@/lib/playerService";
import { LocaleContext, LocaleProvider } from "@/lib/contexts/LocaleContext";
import { RivieraCardEntry } from "./RivieraCardEntry";

jest.mock("@/lib/playerService", () => ({ getJugadorPublico: jest.fn() }));

const original = global.fetch;
const request = jest.fn();
beforeEach(() => {
  global.fetch = request.mockReset();
});
afterEach(() => {
  global.fetch = original;
});

function entry(id: string, locale: "es" | "en" = "es") {
  return (
    <LocaleContext.Provider value={{ locale, setLocale: jest.fn(), isLoading: false }}>
      <RivieraCardEntry id={id} />
    </LocaleContext.Provider>
  );
}

function expectCurrentCopy() {
  const legacy = /riviera\s+card\b/i;
  expect(document.body).not.toHaveTextContent(legacy);
  for (const element of document.querySelectorAll("[aria-label], [title], [alt]")) {
    for (const attr of ["aria-label", "title", "alt"]) {
      expect(element.getAttribute(attr) ?? "").not.toMatch(legacy);
    }
  }
}

it("/player/[rivieraId] renders only the current Privileges name and public ID link", async () => {
  const rivieraId = "RIV-00000042";
  jest.mocked(getJugadorPublico).mockResolvedValueOnce({
    id: "internal", rivieraId, firstName: "Perfil", lastName: "Demo",
    category: "Open", gender: "Male", photo: "", rank: 1, points: 0,
    contact: { email: "", phone: "" }, socials: {}, tournamentResults: [],
    slug: null, age: null, birthDate: null, club: null, nivel: null,
    manoDominante: null, enCancha: null, paisCodigo: null, whatsapp: null,
    rating: 3, ratingPartidos: 0, ratingFiabilidad: 0,
    stats: {
      totalPartidos: 0, victorias: 0, derrotas: 0, empates: 0, pctVictorias: 0,
      setsFavor: 0, setsContra: 0, rachaActual: null, ultimaActividad: null,
      totalRetas: 0, totalTorneosExpress: 0, totalLigas: 0, totalAmericanos: 0,
      participacionesSolo: 0,
    },
  });
  request.mockResolvedValue({ ok: true, json: async () => ({ active: true }) });
  const page = await CanonicalPlayerPage({ params: Promise.resolve({ rivieraId }) });
  render(<LocaleProvider>{page}</LocaleProvider>);
  expect(await screen.findByRole("link", { name: "Ingresar a Mi Espacio" }))
    .toHaveAttribute("href", "https://appriviera.rivieraopen.com/mi-riviera-card/" + rivieraId);
  expect(screen.getByRole("heading", { name: "Riviera Privileges" })).toBeVisible();
  expectCurrentCopy();
});

it.each([true, false])(
  "keeps the same Mi Espacio link in both languages (issued=%s)",
  async (active) => {
    request.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ active }),
    });
    const href = "https://appriviera.rivieraopen.com/mi-riviera-card/RIV-00000042";
    const { rerender } = render(entry("riv-00000042"));
    expect(screen.getByRole("region", { name: "Riviera Privileges" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Riviera Privileges" })).toBeVisible();
    expect(screen.getByText("Tu identidad deportiva digital.")).toBeVisible();
    expect(await screen.findByRole("link", { name: "Ingresar a Mi Espacio" }))
      .toHaveAttribute("href", href);
    expectCurrentCopy();

    rerender(entry("riv-00000042", "en"));
    expect(screen.getByText("Your digital sports identity.")).toBeVisible();
    expect(screen.getByRole("link", { name: "Go to My Space" }))
      .toHaveAttribute("href", href);
    expectCurrentCopy();
    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith(
      "https://appriviera.rivieraopen.com/api/wallet",
      expect.objectContaining({
        method: "POST",
        credentials: "omit",
        body: JSON.stringify({ action: "status", rivieraId: "RIV-00000042" }),
      }),
    );
  },
);
it("never substitutes an internal ID", () => {
  render(entry("123"));
  expect(request).not.toHaveBeenCalled();
  expect(screen.queryByRole("link")).toBeNull();
  expectCurrentCopy();
});
it("respects the emergency switch", async () => {
  request.mockResolvedValue({ status: 403 });
  render(entry("RIV-00000057"));
  expect(
    await screen.findByRole("button", { name: "Ingresar a Mi Espacio" }),
  ).toBeDisabled();
  expect(screen.queryByRole("link")).toBeNull();
  expectCurrentCopy();
});
it("fails closed on an unexpected response", async () => {
  request.mockResolvedValue({ ok: true, status: 200, json: async () => ({}) });
  render(entry("RIV-00000042"));
  expect(
    await screen.findByRole("button", { name: "Reintentar consulta de Riviera Privileges" }),
  ).toBeEnabled();
  expect(screen.queryByRole("link")).toBeNull();
  expectCurrentCopy();
});
