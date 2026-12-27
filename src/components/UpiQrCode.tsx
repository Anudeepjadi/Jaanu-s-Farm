import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { QrCode } from 'lucide-react';
import { MERCHANT_UPI_ID, buildUpiPaymentUri } from '../utils/payment';

interface UpiQrCodeProps {
  amount: number;
  note?: string;
}

export const UpiQrCode: React.FC<UpiQrCodeProps> = ({
  amount,
  note = "Jaanu's Farm Order",
}) => {
  const [svgMarkup, setSvgMarkup] = useState<string | null>(null);
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const uri = buildUpiPaymentUri(amount, note, MERCHANT_UPI_ID);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(uri, {
      width: 192,
      margin: 2,
      color: {
        dark: '#13361C',
        light: '#FFFFFF',
      },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) {
          setDataUrl(url);
          setSvgMarkup(null);
        }
      })
      .catch(() => {
        if (active) setSvgMarkup('error');
      });
    return () => {
      active = false;
    };
  }, [uri]);

  return (
    <div className="flex flex-col items-center p-4 rounded-2xl bg-[#FAF6EC] border border-[#E3D7BC] text-center">
      <div className="w-44 h-44 bg-white rounded-xl border border-[#D9C79B] flex items-center justify-center p-2 shadow-xs">
        {dataUrl ? (
          <img
            src={dataUrl}
            alt={`UPI QR code to pay ₹${amount} to ${MERCHANT_UPI_ID}`}
            className="w-full h-full object-contain"
          />
        ) : svgMarkup === 'error' ? (
          <QrCode className="w-16 h-16 text-[#13361C]/40" />
        ) : (
          <span className="w-6 h-6 border-2 border-[#13361C]/20 border-t-[#13361C] rounded-full animate-spin" />
        )}
      </div>
      <p className="mt-3 text-sm font-bold text-[#13361C] tabular-nums">
        Scan to pay ₹{amount.toFixed(0)}
      </p>
      <p className="text-xs text-[#665B4B] mt-0.5">
        UPI ID: <span className="font-semibold text-[#4F3017]">{MERCHANT_UPI_ID}</span>
      </p>
      <p className="mt-1 text-[11px] text-[#665B4B]">
        Works with GPay, PhonePe, Paytm &amp; BHIM
      </p>
    </div>
  );
};
