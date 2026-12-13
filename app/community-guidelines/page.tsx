import { LegalDocumentPage, legalMetadata } from "../components/legal-document";

export const metadata = legalMetadata("guidelines");

export default function CommunityGuidelinesPage() {
  return <LegalDocumentPage docKey="guidelines" />;
}
