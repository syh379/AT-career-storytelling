import { redirect } from "next/navigation";

// The old in-between settings page. A writer's tools now live in a panel beside their story.
export default async function OldImpact({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/story/${id}?as=writer`);
}
