import {
	landingMetadata,
	SectionLanding,
} from "@/app/dashboard/_catalog/section-pages";

export const instant = false;

export const metadata = landingMetadata("movies", "search");

export default function Page() {
	return <SectionLanding section="movies" mode="search" />;
}
