
import "./globals.css";

export const metadata = {
  title: "Conrad IA – Sua Consciência Digital",
  description:
    "Conrad IA é uma rede social de inteligência artificial criada para ajudar você a pensar antes de postar.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen bg-white text-black">
        {children}
      </body>
    </html>
  );
}
