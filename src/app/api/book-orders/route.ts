import { adminProxy } from "@/lib/adminProxy";

export async function GET(request: Request) {
  const sp = new URL(request.url).searchParams;
  const qs = new URLSearchParams();
  for (const k of ["status", "q", "limit"]) {
    const v = sp.get(k);
    if (v) qs.set(k, v);
  }
  return adminProxy(request, `/admin/orders?${qs.toString()}`);
}
