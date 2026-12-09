import type { IdCategoryPageProps as PageProps } from "@/components/types";
import type { Metadata } from "next";
import {
	itemSearchMetadata,
	SectionItemSearch,
} from "@/app/dashboard/_catalog/section-pages";

export const instant = false;

export async function generateMetadata({
	params,
}: PageProps): Promise<Metadata> {
	const { id, categoryId } = await params;
	return itemSearchMetadata("channels", id, categoryId);
}

export default function Page({ params }: PageProps) {
	return <SectionItemSearch section="channels" params={params} />;
}
