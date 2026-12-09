import { Info } from "lucide-react";

export default function DemoNotice() {
  return (
    <div
      role="status"
      className="flex items-start gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-950"
    >
      <Info aria-hidden="true" size={18} className="mt-0.5 shrink-0" />
      <p>
        Discover products from independent stores, check out, and track your orders.
      </p>
    </div>
  );
}
