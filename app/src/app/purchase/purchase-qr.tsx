"use client";

import { useEffect, useRef, useState } from "react";
import { QrCode } from "lucide-react";

export function PurchaseQr({
  src,
  onMissing,
}: {
  src: string;
  onMissing?: () => void;
}) {
  const [failed, setFailed] = useState(false);
  const imageRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const image = imageRef.current;
    if (image && image.complete && image.naturalWidth === 0) {
      setFailed(true);
      onMissing?.();
    }
  }, [onMissing]);

  if (failed) {
    return (
      <div className="flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-secondary/50 px-5 text-center">
        <QrCode className="size-8 text-muted-foreground" />
        <span className="text-sm font-semibold">收款码待配置</span>
        <small className="text-[11px] leading-5 text-muted-foreground">
          请把支付宝收款码保存到 public/alipay-qr.png，或设置 ALIPAY_QR_PATH。
        </small>
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element -- QR code must remain pixel-crisp; image optimization is unnecessary.
    <img
      ref={imageRef}
      className="mx-auto block w-full rounded-xl object-contain"
      src={src}
      alt="支付宝收款码"
      onError={() => {
        setFailed(true);
        onMissing?.();
      }}
    />
  );
}
