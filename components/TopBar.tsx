import Link from "next/link";

export function TopBar({ children }: { children?: React.ReactNode }) {
  return (
    <header className="flex items-center justify-between border-b border-line bg-white px-6 py-4 md:px-12">
      <Link href="/" className="text-2xl font-extrabold tracking-tight text-petrol">
        Prova<span className="text-coral">.</span>
      </Link>
      <div className="flex flex-wrap items-center justify-end gap-3">{children}</div>
    </header>
  );
}
