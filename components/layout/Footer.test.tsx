import { act } from "@testing-library/react";
import { hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { LocaleProvider } from "@/lib/contexts/LocaleContext";
import { mexicoYear } from "@/lib/mexicoYear";
import { Footer } from "./Footer";

describe("Año del sitio oficial", () => {
  it("cambia a medianoche de Ciudad de México, no a medianoche UTC", () => {
    expect(mexicoYear(new Date("2027-01-01T05:59:59Z"))).toBe("2026");
    expect(mexicoYear(new Date("2027-01-01T06:00:00Z"))).toBe("2027");
  });

  it("hidrata HTML de la caché del año anterior antes de mostrar el año actual", async () => {
    const host = document.createElement("div");
    const onRecoverableError = jest.fn();
    const previousYear = String(Number(mexicoYear()) - 1);
    const footer = <LocaleProvider><Footer serverYear={previousYear} /></LocaleProvider>;
    host.innerHTML = renderToString(footer);
    expect(host).toHaveTextContent("© " + previousYear);
    let root: Root | undefined;
    try {
      await act(async () => {
        root = hydrateRoot(host, footer, { onRecoverableError });
      });
      expect(onRecoverableError).not.toHaveBeenCalled();
      expect(host).toHaveTextContent("© " + mexicoYear());
    } finally {
      act(() => root?.unmount());
    }
  });
});
