import "@testing-library/jest-dom";
import { render, screen } from "@testing-library/react";
import { RivieraCardEntry } from "./RivieraCardEntry";

const original = global.fetch;
const request = jest.fn();
beforeEach(() => {
  global.fetch = request.mockReset();
});
afterEach(() => {
  global.fetch = original;
});

it.each([
  [true, "Acceder a mi Riviera Card"],
  [false, "Descargar mi Riviera Card"],
] as const)(
  "reads the status once across layouts (issued=%s)",
  async (active, name) => {
    request.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ active }),
    });
    render(<RivieraCardEntry id="riv-00000042" />);
    expect(await screen.findByRole("link", { name })).toHaveAttribute(
      "href",
      "https://appriviera.rivieraopen.com/mi-riviera-card/RIV-00000042",
    );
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
  render(<RivieraCardEntry id="123" />);
  expect(request).not.toHaveBeenCalled();
  expect(screen.queryByRole("link")).toBeNull();
});
it("respects the emergency switch", async () => {
  request.mockResolvedValue({ status: 403 });
  render(<RivieraCardEntry id="RIV-00000057" />);
  expect(
    await screen.findByRole("button", { name: "Descargar mi Riviera Card" }),
  ).toBeDisabled();
  expect(screen.queryByRole("link")).toBeNull();
});
it("fails closed on an unexpected response", async () => {
  request.mockResolvedValue({ ok: true, status: 200, json: async () => ({}) });
  render(<RivieraCardEntry id="RIV-00000042" />);
  expect(
    await screen.findByRole("button", { name: /Reintentar/ }),
  ).toBeEnabled();
  expect(screen.queryByRole("link")).toBeNull();
});
