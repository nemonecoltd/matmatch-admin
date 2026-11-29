import { adminProxy } from "@/lib/adminProxy";

export async function GET(request: Request) {
  const sp = new URL(request.url).searchParams;
  const limit = sp.get("limit") ?? "20";
  const tier = sp.get("tier") ?? "manual";
  return adminProxy(request, `/admin/keyword-radar?limit=${encodeURIComponent(limit)}&tier=${encodeURIComponent(tier)}`);
}
