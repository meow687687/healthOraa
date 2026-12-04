import { ShoppingBag } from "lucide-react";
import { ERROR_BOX, EmptyState, LABEL } from "@healthoraa/ui";
import { useAuth } from "../../context/AuthContext";
import { useCustomerFeatureFlags } from "../../hooks/useCustomerFeatureFlags";
import { useShopProducts } from "../../hooks/usePatientShop";
import { ProductCard } from "./ProductCard";

function ReadOnlyShopCatalog() {
  const { isDemoData } = useAuth();
  const products = useShopProducts();

  if (products.isPending) return <p className="py-16 text-center text-sm text-text-secondary">Loading the catalogue...</p>;
  const productList = products.data ?? [];

  return (
    <div className="space-y-8">
      <header className="space-y-1.5">
        <p className={LABEL}>Wellness shop</p>
        <h2 className="font-display text-heading-sm font-medium tracking-tight text-text-primary">Supplements, skincare and equipment</h2>
        <p className="text-sm text-text-secondary">Catalogue preview. Ordering is not available here.</p>
      </header>
      {isDemoData && (
        <aside aria-label="Sample catalog notice" className="rounded-featured border border-aura-line bg-aura-s2 p-4 text-sm text-text-secondary">
          Sample listings only. Product claims, prices, stock, and delivery terms need client approval.
        </aside>
      )}
      {products.isError ? (
        <div className="space-y-2">
          <div className={ERROR_BOX} role="alert">Catalog could not be loaded. {products.error.message}</div>
          <button
            type="button"
            onClick={() => void products.refetch()}
            disabled={products.isFetching}
            className="min-h-11 rounded border border-aura-line2 px-3 text-sm font-medium text-text-primary underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-blue disabled:opacity-60"
          >
            {products.isFetching ? "Retrying..." : "Try again"}
          </button>
        </div>
      ) : productList.length === 0 ? (
        <EmptyState icon={ShoppingBag} title="No products to preview" description="Example products will appear here when they are available." action={{ label: "Refresh catalogue", onClick: () => void products.refetch() }} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {productList.map((product) => <ProductCard key={product.id} product={product} sampleOnly={isDemoData} />)}
        </div>
      )}
    </div>
  );
}

export default function PatientShopView() {
  const availability = useCustomerFeatureFlags();
  if (availability.isPending) return <p className="py-16 text-center text-sm text-text-secondary">Checking catalogue availability...</p>;
  if (availability.isError) return <div role="alert" className={ERROR_BOX}>Shop availability could not be loaded. The catalogue remains unavailable.</div>;
  if (availability.data.shop_enabled) return <ReadOnlyShopCatalog />;

  return (
    <section aria-labelledby="shop-title" className="space-y-5">
      <header className="space-y-1.5">
        <p className={LABEL}>Wellness shop</p>
        <h2 id="shop-title" className="font-display text-heading-sm font-medium tracking-tight text-text-primary">Coming soon</h2>
        <p className="text-sm text-text-secondary">Product browsing and checkout are paused while we prepare the next release.</p>
      </header>
      <div className="rounded-featured border border-aura-line bg-aura-s1 p-6 md:p-10">
        <div className="max-w-xl space-y-5">
          <span className="flex h-14 w-14 items-center justify-center rounded border border-accent-emerald/20 bg-accent-emerald/10 text-accent-emerald">
            <ShoppingBag className="h-6 w-6" aria-hidden="true" />
          </span>
          <div className="space-y-2">
            <h3 className="font-display text-body-lg font-medium text-text-primary">A considered wellness shop is on the way</h3>
            <p className="text-sm leading-relaxed text-text-secondary">We&apos;re preparing a curated range of supplements, skincare and equipment. Shopping will open in a later release.</p>
          </div>
          <p className="inline-flex items-center gap-2 rounded border border-aura-line bg-aura-s2 px-4 py-2 text-xs font-medium text-text-secondary">Existing order records are retained</p>
        </div>
      </div>
    </section>
  );
}
