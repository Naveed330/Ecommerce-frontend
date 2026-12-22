import type { NextConfig } from "next";

const nextConfig: NextConfig = {
    async headers() {
        return [{ source: "/store/checkout/:path*", headers: [{ key: "Referrer-Policy", value: "no-referrer" }] }];
    },
    images: {
        remotePatterns: [
            {
                protocol: "https",
                hostname: "s3.joveratourism.ae",
                pathname: "/ecommerce/**",
            },
        ],
    },
};

export default nextConfig;
