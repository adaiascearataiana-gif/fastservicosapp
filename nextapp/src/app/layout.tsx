import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FAST Log — painel",
  description: "Painel operacional FAST Log",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
