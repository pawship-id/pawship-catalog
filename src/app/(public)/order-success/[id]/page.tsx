"use client";
import ErrorPublicPage from "@/components/error-public-page";
import LoadingPage from "@/components/loading";
import { Button } from "@/components/ui/button";
import { getById } from "@/lib/apiService";
import { currencyFormat } from "@/lib/helpers";
import { OrderData } from "@/lib/types/order";
import { CheckCircle, ShoppingCart } from "lucide-react";
import Link from "next/link";
import { useT } from "@/context/LanguageContext";
import type { MessageKey } from "@/lib/i18n/messages";
import { useParams } from "next/navigation";
import React, { useEffect, useState } from "react";

/** Reseller (B2B) orders go to the reseller line, retail (B2C) to the retail line. */
const WA_NUMBER = {
  B2B: "628158843760",
  B2C: "6281231351150",
} as const;

export default function OrderSuccess() {
  const t = useT();
  const params = useParams();
  const id = params.id as string;

  const [order, setOrder] = useState<OrderData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const handleConfirmViaWA = () => {
    const items = order?.orderDetails
      .map(
        (el) =>
          `• ${el.quantity}x ${el.productName} ${el.variantName} ${el.sku ? `(SKU: ${el.sku})` : "(SKU: -)"} : ${currencyFormat(el.subTotal, order.currency)}`
      )
      .join("\n");

    // A pickup order has no delivery address and no shipping fee to quote, so
    // the message asks about the pickup schedule instead.
    const isPickup = !!order?.isPickup;
    const line = (key: MessageKey, value?: string) => `*${t(key)}:* ${value ?? "-"}`;

    const msg = [
      "*Hi Pawship!*",
      "",
      `${t("os.m.hi")}:`,
      "",
      line("os.m.order", order?.invoiceNumber),
      line("os.m.name", order?.shippingAddress.fullName),
      line("os.m.phone", order?.shippingAddress.phone),
      line("os.m.method", t(isPickup ? "os.m.pickup" : "os.m.delivery")),
      ...(isPickup
        ? []
        : [line("os.m.address", order?.shippingAddress.address), line("os.m.fee", `_${t("os.m.feeNo")}_`)]),
      "",
      `*${t("os.m.items")}:*`,
      items,
      "",
      t(isPickup ? "os.m.endPickup" : "os.m.endShip"),
    ].join("\n");

    const encodedMsg = encodeURIComponent(msg);
    const phone = WA_NUMBER[order?.orderType === "B2B" ? "B2B" : "B2C"];
    window.open(`https://wa.me/${phone}?text=${encodedMsg}`, "_blank");
  };

  const fetchOrderById = async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await getById<OrderData>("/api/public/orders", id);

      if (response.data) {
        setOrder(response.data);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrderById();
  }, []);

  if (loading) {
    return <LoadingPage />;
  }

  if (error) {
    return <ErrorPublicPage errorMessage={error} />;
  }

  if (!order) {
    return <ErrorPublicPage errorMessage={t("pd.notFound")} />;
  }

  if (order.status !== "pending confirmation") {
    return (
      <div className="flex items-center justify-center py-16 px-6 sm:px-8">
        <div className="w-full max-w-md mx-auto p-8 bg-white rounded-2xl shadow-2xl border border-green-100 transition duration-300 ease-in-out">
          <div className="text-center space-y-8">
            {/* Ikon Sukses */}
            <div className="flex justify-center">
              <div className="w-20 h-20 rounded-full bg-green-50 flex items-center justify-center shadow-xl">
                <CheckCircle className="w-10 h-10 text-green-500" />
              </div>
            </div>

            <div className="space-y-2">
              <h1 className="text-2xl md:text-3xl font-extrabold text-gray-800 tracking-tight">
                {t("os.paid")}
              </h1>
              <p className="text-base md:text-lg text-gray-700 px-2 font-semibold">
                {t("os.id", { id: order.invoiceNumber })}
              </p>
              <p className="text-base md:text-lg text-gray-500 px-2">
                {t("os.paidLead")}
              </p>
            </div>

            <div className="pt-2">
              <Button
                className="w-full inline-flex items-center justify-center gap-2 py-3 h-12 bg-green-500 hover:bg-green-400 text-white font-semibold rounded-lg shadow-md transition duration-200 ease-in-out cursor-pointer"
                asChild
              >
                <Link href={"/catalog"} className="text-lg">
                  <ShoppingCart className="w-5 h-5" />
                  {t("os.shop")}
                </Link>
              </Button>
            </div>

            <a
              href={`/my-orders/${order._id}`}
              className="text-sm font-medium text-gray-500 hover:text-green-500 transition duration-200"
            >
              {t("os.view")}
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center py-16 px-6 sm:px-8">
      <div className="w-full max-w-md mx-auto p-8 bg-white rounded-2xl shadow-2xl border border-green-100 transition duration-300 ease-in-out">
        <div className="text-center space-y-8">
          <div className="flex justify-center">
            <div className="w-20 h-20 rounded-full bg-green-50 flex items-center justify-center shadow-lg">
              <CheckCircle className="w-10 h-10 text-green-500" />
            </div>
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl md:text-3xl font-extrabold text-gray-800 tracking-tight">
              {t("os.done")}
            </h1>
            <p className="text-base md:text-lg text-gray-700 px-2 font-semibold">
              {t("os.id", { id: order.invoiceNumber })}
            </p>
            <p className="text-base md:text-lg text-gray-500 px-2">
              {t(order.isPickup ? "os.pickup" : "os.ship")}
            </p>
          </div>

          <div className="pt-2">
            <Button
              onClick={handleConfirmViaWA}
              className="w-full inline-flex items-center justify-center gap-2 py-3 h-12 bg-green-500 hover:bg-green-400 text-white font-semibold rounded-lg shadow-md transition duration-200 ease-in-out cursor-pointer"
            >
              {t("os.wa")}
            </Button>
          </div>
          <a
            href={`/my-orders/${order._id}`}
            className="text-sm font-medium text-gray-500 hover:text-green-500 transition duration-200"
          >
            {t("os.view")}
          </a>
        </div>
      </div>
    </div>
  );
}
