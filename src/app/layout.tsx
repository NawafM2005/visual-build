import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://visualbuild.ca"),
  title: {
    default: "VisualBuild — AI Home Transformation for Contractors",
    template: "%s | VisualBuild",
  },
  description:
    "Show customers exactly what their roof, driveway, windows, or doors will look like — before they commit. Upload a photo, pick a material, get a photorealistic AI preview in seconds.",
  applicationName: "VisualBuild",
  keywords: [
    "contractor visualization tool",
    "AI home renovation preview",
    "before and after home renovation",
    "roofing visualization software",
    "driveway visualization",
    "home exterior visualizer",
    "contractor sales tool",
    "AI home improvement",
  ],
  authors: [{ name: "VisualBuild" }],
  openGraph: {
    type: "website",
    siteName: "VisualBuild",
    title: "VisualBuild — AI Home Transformation for Contractors",
    description:
      "Show customers exactly what their home will look like before they commit. Photorealistic AI previews in seconds.",
    images: [{ url: "/og.jpg", width: 1200, height: 630, alt: "VisualBuild — before and after home transformation" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "VisualBuild — AI Home Transformation for Contractors",
    description:
      "Show customers exactly what their home will look like before they commit. Photorealistic AI previews in seconds.",
    images: ["/og.jpg"],
  },
  icons: { icon: "/logo.png", apple: "/logo.png" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {children}
        <Toaster position="bottom-right" richColors closeButton />
      </body>
    </html>
  );
}
