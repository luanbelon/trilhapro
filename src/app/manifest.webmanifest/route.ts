import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    name: "TrilhaPro",
    short_name: "TrilhaPro",
    description: "Análise de editais e trilhas de estudo para concursos.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#F8FAFC",
    theme_color: "#4F46E5",
    lang: "pt-BR",
    icons: [{ src: "/icons/icon.svg", sizes: "any", type: "image/svg+xml" }],
  });
}
