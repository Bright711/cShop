import Link from "@/components/Link";

export default function BrandLogo({ className = "" }: { className?: string }) {
  return (
    <Link
      href="/"
      aria-label="C-Shop home"
      className={`inline-flex shrink-0 items-baseline font-bold tracking-tight text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700 ${className}`}
    >
      <span className="text-emerald-700">C</span>-Shop<span className="text-emerald-700">.</span>
    </Link>
  );
}
