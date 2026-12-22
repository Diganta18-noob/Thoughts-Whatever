import { redirect } from "next/navigation";

export default async function LoginRedirect(
  props: {
    searchParams: Promise<{ from?: string; next?: string }>;
  }
) {
  const searchParams = await props.searchParams;
  const target = searchParams.from || searchParams.next;
  const param = target ? `?from=${encodeURIComponent(target)}` : "";
  redirect(`/admin/login${param}`);
}
