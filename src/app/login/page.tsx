import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { loginAction } from "@/lib/actions";
import { Topbar } from "@/components/Topbar";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ msg?: string; type?: string }>;
}) {
  const session = await getAdminSession();
  if (session) {
    redirect("/admin/dashboard");
  }
  const sp = await searchParams;

  return (
    <>
      <Topbar session={null} />
      <main className="container">
        <div className="login-wrap">
          <div className="card">
            <h1 className="card-title">Login Administrator SI-HALTE Palu</h1>
            {sp.msg && (
              <div className={`alert alert-${sp.type || "danger"}`}>{sp.msg}</div>
            )}
            <form action={loginAction}>
              <div className="form-group" style={{ marginBottom: 12 }}>
                <label htmlFor="username">Username</label>
                <input
                  type="text"
                  id="username"
                  name="username"
                  required
                  autoFocus
                  placeholder="Masukkan username"
                />
              </div>
              <div className="form-group" style={{ marginBottom: 16 }}>
                <label htmlFor="password">Password</label>
                <input
                  type="password"
                  id="password"
                  name="password"
                  required
                  placeholder="Masukkan password"
                />
              </div>
              <button type="submit" className="btn btn-primary" style={{ width: "100%" }}>
                Masuk ke Panel Admin
              </button>
            </form>
            <p className="muted" style={{ marginTop: 14, textAlign: "center" }}>
              Akun default demo: <span className="mono">admin</span> /{" "}
              <span className="mono">admin123</span>
            </p>
          </div>
        </div>
      </main>
    </>
  );
}
