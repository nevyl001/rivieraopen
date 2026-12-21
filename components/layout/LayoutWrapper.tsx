"use client";

import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { DocumentTitle } from "@/components/layout/DocumentTitle";
import { LocaleProvider } from "@/lib/contexts/LocaleContext";
export function LayoutWrapper({ children }: { children: React.ReactNode }) {
  return (
    <LocaleProvider>
      <DocumentTitle />
      <Header />
      <main className="min-h-screen">{children}</main>
      <Footer />
    </LocaleProvider>
  );
}
