import { PurchaseView } from "./purchase-view";

export default function PurchasePage() {
  const qrPath = process.env.ALIPAY_QR_PATH?.trim() || "/alipay-qr.png";
  const contact = process.env.PAYMENT_CONTACT?.trim();

  return <PurchaseView qrPath={qrPath} contact={contact} />;
}
