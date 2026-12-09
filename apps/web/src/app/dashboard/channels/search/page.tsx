import {
	landingMetadata,
	SectionLanding,
} from "@/app/dashboard/_catalog/section-pages";

export const instant = false;

export const metadata = landingMetadata("channels", "search");

export default function Page() {
	return <SectionLanding section="channels" mode="search" />;
}
