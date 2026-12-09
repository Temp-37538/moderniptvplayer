import {
	landingMetadata,
	SectionLanding,
} from "@/app/dashboard/_catalog/section-pages";

export const instant = false;

export const metadata = landingMetadata("series", "search");

export default function Page() {
	return <SectionLanding section="series" mode="search" />;
}
