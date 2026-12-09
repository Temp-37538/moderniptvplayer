import {
	landingMetadata,
	SectionLanding,
} from "@/app/dashboard/_catalog/section-pages";

export const instant = false;

export const metadata = landingMetadata("channels", "browse");

export default function Page() {
	return <SectionLanding section="channels" mode="browse" />;
}
