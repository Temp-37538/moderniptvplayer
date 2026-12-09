import type { IdPageProps as PageProps } from "@/components/types";
import type { Metadata } from "next";
import {
	categoriesMetadata,
	SectionCategories,
} from "@/app/dashboard/_catalog/section-pages";

export const instant = false;

export async function generateMetadata({
	params,
}: PageProps): Promise<Metadata> {
	const { id } = await params;
	return categoriesMetadata("channels", "browse", id);
}

export default function Page({ params }: PageProps) {
	return <SectionCategories section="channels" mode="browse" params={params} />;
}
