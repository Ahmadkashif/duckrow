import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Duckrow", short_name: "Duckrow", start_url: "/app", display: "standalone", background_color: "#EEF7F3", theme_color: "#0E5E6F",
    icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png" }],
  };
}
