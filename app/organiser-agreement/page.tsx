import { LegalDocumentPage, legalMetadata } from "../components/legal-document";

export const metadata = legalMetadata("organiser");

export default function OrganiserAgreementPage() {
  return <LegalDocumentPage docKey="organiser" />;
}
