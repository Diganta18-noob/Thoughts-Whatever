import { redirect } from "next/navigation";

export default async function ResetPasswordRedirect(
  props: {
    searchParams: Promise<{ token?: string }>;
  }
) {
  const searchParams = await props.searchParams;
  const token = searchParams.token ? `?token=${encodeURIComponent(searchParams.token)}` : "";
  redirect(`/admin/reset-password${token}`);
}
