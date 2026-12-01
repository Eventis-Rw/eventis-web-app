import { LegalDocumentPage, legalMetadata } from "../components/legal-document";

export const metadata = legalMetadata("cookies");

export default function CookiesPolicyPage() {
  return <LegalDocumentPage docKey="cookies" />;
}
