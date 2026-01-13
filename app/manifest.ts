import type { MetadataRoute } from "next"

export default function manifest(): MetadataRoute.Manifest {
    return {
        name: "ActiveReader",
        short_name: "ActiveReader",
        description: "Читайте книги эффективнее с AI-проверками понимания",
        start_url: "/",
        display: "standalone",
        background_color: "#ffffff",
        theme_color: "#000000",
        icons: [
            {
                src: "/icon-light-32x32.png",
                sizes: "32x32",
                type: "image/png",
                purpose: "any",
            },
            {
                src: "/icon-dark-32x32.png",
                sizes: "32x32",
                type: "image/png",
                purpose: "any",
            },
            {
                src: "/icon.svg",
                sizes: "any",
                type: "image/svg+xml",
            },
        ],
    }
}
