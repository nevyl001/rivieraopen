import { render, screen } from "@testing-library/react";
import { LocaleProvider } from "@/lib/contexts/LocaleContext";
import { FeaturedPlayersClient } from "./FeaturedPlayersClient";

it.each([
  ["es", "Por ahora no hay jugadores destacados."],
  ["en", "There are no featured players yet."],
] as const)("muestra el estado vacío en %s", (locale, message) => {
  localStorage.clear();
  render(
    <LocaleProvider defaultLocale={locale}>
      <FeaturedPlayersClient players={[]} />
    </LocaleProvider>
  );
  expect(screen.getByText(message)).toBeVisible();
});
