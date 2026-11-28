import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Timbre",
    short_name: "Timbre",
    description: "Teach AI how you write.",
    start_url: "/",
    display: "standalone",
    background_color: "#FBF7F2",
    theme_color: "#D93A17",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
