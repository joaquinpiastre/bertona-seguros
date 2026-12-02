import type { Metadata, Viewport } from "next";
import { MarcoSorteo } from "@/components/sorteo/Publico";

export const metadata: Metadata = {
  title: "Sorteo Speedway",
  description: "Participá gratis del sorteo de una moto 110 de Bertona Seguros, sponsor oficial del Gran Premio de Speedway de San Rafael: completá tus datos y enviá tu código por WhatsApp para tener doble chance.",
};

export const viewport: Viewport = { themeColor: "#0d1e3a" };

export default function SorteoLayout({ children }: { children: React.ReactNode }) {
  return <MarcoSorteo>{children}</MarcoSorteo>;
}
