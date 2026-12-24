import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FAST Serviços — painel",
  description: "Painel de leitura do FAST Serviços",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
