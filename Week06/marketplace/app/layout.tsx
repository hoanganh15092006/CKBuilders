import type { Metadata } from "next";
import "./globals.css";
import Providers from "./provider";

export const metadata: Metadata = {
  title: "HoangAnh DOB DEX | Trustless CKB Spore Exchange",
  description:
    "Non-custodial Digital Object (Spore) marketplace on Nervos CKB Testnet powered by on-chain DEX lock scripts.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
