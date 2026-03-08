import ClientCategoryPage from "./ClientCategoryPage";

export default async function Page({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category } = await params;

  return <ClientCategoryPage category={category} />;
}