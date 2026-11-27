import { LegalDocumentPage, legalMetadata } from "../components/legal-document";

export const metadata = legalMetadata("terms");

export default function TermsPage() {
  return <LegalDocumentPage docKey="terms" />;
}
