// Re-mounted on every storefront navigation, so each page plays the enter animation.
export default function StoreTemplate({ children }: { children: React.ReactNode }) {
    return <main className="store-route">{children}</main>;
}