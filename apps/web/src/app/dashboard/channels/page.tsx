import {
	landingMetadata,
	SectionLanding,
} from "@/app/dashboard/_catalog/section-pages";

export const instant = false;

export const metadata = landingMetadata("channels");

export default function Page() {
	return <SectionLanding section="channels" />;
}
