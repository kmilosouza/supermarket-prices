import type { StoreId } from "@/lib/types";

/** Each store's own icon (from its website's favicon), served from public/stores/. */
const LOGO: Record<StoreId, string> = {
  continente: "/stores/continente.png",
  pingodoce: "/stores/pingodoce.png",
  auchan: "/stores/auchan.png",
  lidl: "/stores/lidl.svg",
};

const SIZE = { xs: "h-4 w-4", sm: "h-5 w-5", md: "h-7 w-7", lg: "h-10 w-10" } as const;

/** Store icon. Decorative (alt=""): the store name is always shown next to it. */
export function StoreLogo({ store, size = "sm", className = "" }: { store: StoreId; size?: keyof typeof SIZE; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- tiny static icons, no optimization needed
    <img
      src={LOGO[store]}
      alt=""
      aria-hidden="true"
      className={`${SIZE[size]} shrink-0 rounded-md bg-white object-contain ring-1 ring-black/10 ${className}`}
    />
  );
}
