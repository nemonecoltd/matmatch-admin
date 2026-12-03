import { adminProxy } from "@/lib/adminProxy";

export async function POST(request: Request, { params }: { params: { id: string } }) {
  return adminProxy(request, `/admin/orders/${encodeURIComponent(params.id)}/regrant`);
}
