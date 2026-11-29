import { adminProxy } from "@/lib/adminProxy";

export async function GET(request: Request) {
  const limit = new URL(request.url).searchParams.get("limit") ?? "20";
  return adminProxy(request, `/admin/keyword-radar?limit=${encodeURIComponent(limit)}`);
}
