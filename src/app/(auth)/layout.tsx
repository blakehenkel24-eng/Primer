export const dynamic = "force-dynamic";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex items-center justify-center px-6 py-12">
      <div className="brand-panel w-full max-w-md space-y-6 rounded-md p-8">
        {children}
      </div>
    </div>
  );
}
