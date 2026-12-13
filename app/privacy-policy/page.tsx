import { LegalDocumentPage, legalMetadata } from "../components/legal-document";

export const metadata = legalMetadata("privacy");

export default function PrivacyPolicyPage() {
  return <LegalDocumentPage docKey="privacy" />;
}
