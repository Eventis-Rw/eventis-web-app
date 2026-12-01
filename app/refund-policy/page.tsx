import { LegalDocumentPage, legalMetadata } from "../components/legal-document";

export const metadata = legalMetadata("refunds");

export default function RefundPolicyPage() {
  return <LegalDocumentPage docKey="refunds" />;
}
