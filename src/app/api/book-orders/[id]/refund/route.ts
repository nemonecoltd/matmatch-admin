import { adminProxy } from "@/lib/adminProxy";

export async function POST(request: Request, { params }: { params: { id: string } }) {
  const sp = new URL(request.url).searchParams;
  const qs = new URLSearchParams();
  qs.set("reason", sp.get("reason") ?? "");
  qs.set("force", sp.get("force") === "true" ? "true" : "false");
  return adminProxy(request, `/admin/orders/${encodeURIComponent(params.id)}/refund?${qs.toString()}`);
}
