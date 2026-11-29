import { adminProxy } from "@/lib/adminProxy";

export async function POST(request: Request) {
  return adminProxy(request, "/admin/keyword-radar/status");
}
