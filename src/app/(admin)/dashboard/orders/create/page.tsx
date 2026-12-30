"use client";
import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createData, getAll } from "@/lib/apiService";
import {
  IAppliedPromotion,
  IOrderDetail,
  OrderData,
  OrderForm,
} from "@/lib/types/order";
import LoadingPage from "@/components/loading";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ArrowLeft,
  Package,
  User,
  MapPin,
  Truck,
  Plus,
  Search,
  Trash2,
  Save,
  Mail,
  Phone,
  Ticket,
  X,
} from "lucide-react";
import { currencyFormat } from "@/lib/helpers";
import { showErrorAlert, showSuccessAlert } from "@/lib/helpers/sweetalert2";
import { UserData } from "@/lib/types/user";
import { ProductData, TCurrency } from "@/lib/types/product";
import Link from "next/link";
import Image from "next/image";
import ProductSelectorModal from "@/components/admin/orders/product-selector-modal";
import VariantSelectorModal from "@/components/admin/orders/variant-selector-modal";
import PromotionSelectorModal from "@/components/admin/orders/promotion-selector-modal";
import { summarizeBenefits } from "@/lib/helpers/promotion-engine";
import { revalidateAppliedPromotions } from "@/lib/helpers/promotion-client";
import type {
  EvaluationCart,
  EvaluationCustomer,
  PromotionEvaluationSuccess,
} from "@/lib/types/promotion";
import { Textarea } from "@/components/ui/textarea";

export default function CreateOrderPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Customer Selection
  const [customers, setCustomers] = useState<UserData[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<UserData | null>(
    null,
  );
  // NOTE: customerId is the actual user ID that will be saved in order.userId
  // This allows admin to create orders on behalf of specific customers
  const [customerId, setCustomerId] = useState("");
  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [customerSearchQuery, setCustomerSearchQuery] = useState("");

  // Product Selection
  const [products, setProducts] = useState<ProductData[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<ProductData | null>(
    null,
  );
  const [showProductModal, setShowProductModal] = useState(false);
  const [showVariantSelection, setShowVariantSelection] = useState(false);
  const [orderItems, setOrderItems] = useState<IOrderDetail[]>([]);

  // Order Form
  const [currency, setCurrency] = useState<TCurrency>("IDR");
  const [shippingCost, setShippingCost] = useState(0);
  const [discountShipping, setDiscountShipping] = useState(0);

  // Promotion
  const [showPromotionModal, setShowPromotionModal] = useState(false);
  const [appliedPromotions, setAppliedPromotions] = useState<
    IAppliedPromotion[]
  >([]);
  const [shippingAddress, setShippingAddress] = useState({
    fullName: "",
    email: "",
    phone: "",
    country: "",
    city: "",
    district: "",
    zipCode: "",
    address: "",
  });

  const countries = [
    { country: "Indonesia", code: "ID" },
    { country: "Singapore", code: "SG" },
    { country: "Malaysia", code: "MY" },
    { country: "Thailand", code: "TH" },
    { country: "Philippines", code: "PH" },
    { country: "Vietnam", code: "VN" },
    { country: "Hong Kong", code: "HK" },
    { country: "China", code: "CN" },
    { country: "Japan", code: "JP" },
    { country: "South Korea", code: "KR" },
    { country: "Australia", code: "AU" },
    { country: "New Zealand", code: "NZ" },
    { country: "United States", code: "US" },
    { country: "United Kingdom", code: "UK" },
    { country: "Canada", code: "CA" },
  ];

  // Fetch customers
  const fetchCustomers = async () => {
    try {
      setLoading(true);
      const response = await getAll<UserData>("/api/admin/users");

      if (response.data) {
        // Filter only retail and reseller users
        const filteredUsers = response.data.filter(
          (user) => user.role === "retail" || user.role === "reseller",
        );
        setCustomers(filteredUsers);
      }
    } catch (error) {
      console.error("Failed to fetch customers:", error);
      showErrorAlert("Error", "Failed to load customers");
    } finally {
      setLoading(false);
    }
  };

  // Fetch products
  const fetchProducts = async () => {
    try {
      setLoading(true);
      const response = await getAll<ProductData>("/api/admin/products");
      if (response.data) {
        setProducts(response.data);
      }
    } catch (error) {
      console.error("Failed to fetch products:", error);
      showErrorAlert("Error", "Failed to load products");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, []);

  // Update order items when currency changes
  useEffect(() => {
    // NOTE: originalPrice already contains all currencies from variant
    // We only need to recalculate subtotals for the selected currency
    if (orderItems.length > 0) {
      const updatedItems = orderItems.map((item) => {
        const newBasePrice = item.originalPrice[currency] || 0;
        const updatedItem: IOrderDetail = { ...item };

        // Recalculate discounted price if discount exists
        if (item.discountPercentage && item.discountPercentage > 0) {
          const discountedPrice =
            newBasePrice - (newBasePrice * item.discountPercentage) / 100;
          if (!updatedItem.discountedPrice) updatedItem.discountedPrice = {};
          updatedItem.discountedPrice[currency] = discountedPrice;
          updatedItem.subTotal = discountedPrice * item.quantity;
        } else {
          // No discount - set to null and 0
          updatedItem.discountedPrice = null;
          updatedItem.discountPercentage = 0;
          updatedItem.subTotal = newBasePrice * item.quantity;
        }

        return updatedItem;
      });

      setOrderItems(updatedItems);
    }
  }, [currency]);

  // Applied promotion discounts are currency-specific — clear them when the
  // order currency changes so a stale amount is never carried over.
  useEffect(() => {
    setAppliedPromotions([]);
  }, [currency]);

  // Select customer and populate shipping address
  const handleSelectCustomer = (customer: UserData) => {
    setSelectedCustomer(customer);
    // NOTE: Set customerId from selected customer - this will be used as userId in order
    setCustomerId(customer._id);

    // Set currency based on role
    if (customer.role === "retail") {
      setCurrency("IDR");
    } else if (
      customer.role === "reseller" &&
      customer.resellerCategory?.currency
    ) {
      setCurrency(customer.resellerCategory.currency as TCurrency);
    } else {
      setCurrency("IDR"); // Default fallback
    }

    // Populate shipping address from customer profile
    if (customer.role === "retail" && customer.retailProfile?.shippingAddress) {
      setShippingAddress({
        fullName: customer.fullName,
        email: customer.email,
        phone: customer.phoneNumber,
        country: customer.retailProfile.shippingAddress.country || "",
        city: customer.retailProfile.shippingAddress.city || "",
        district: customer.retailProfile.shippingAddress.district || "",
        zipCode: customer.retailProfile.shippingAddress.zipCode || "",
        address: customer.retailProfile.shippingAddress.address || "",
      });
    } else if (
      customer.role === "reseller" &&
      customer.resellerProfile?.shippingAddress
    ) {
      setShippingAddress({
        fullName: customer.fullName,
        email: customer.email,
        phone: customer.phoneNumber,
        country: customer.resellerProfile.shippingAddress.country || "",
        city: customer.resellerProfile.shippingAddress.city || "",
        district: customer.resellerProfile.shippingAddress.district || "",
        zipCode: customer.resellerProfile.shippingAddress.zipCode || "",
        address: customer.resellerProfile.shippingAddress.address || "",
      });
    } else {
      // Default to customer basic info
      setShippingAddress({
        fullName: customer.fullName,
        email: customer.email,
        phone: customer.phoneNumber,
        country: "",
        city: "",
        district: "",
        zipCode: "",
        address: "",
      });
    }

    // LL-046 (BULOO_DATA_SOURCE=buloo): a linked retail customer's address lives in Buloo
    if (customer.role === "retail" && customer._id) {
      fetch(`/api/admin/users/${customer._id}/profile`)
        .then((r) => r.json())
        .then((p) => {
          const a = p?.data?.bulooManaged && !p.data.bulooUnavailable ? p.data.retailProfile?.shippingAddress : null;
          if (!a?.address) return;
          setShippingAddress((prev) => ({
            ...prev,
            fullName: p.data.fullName || prev.fullName,
            country: a.country || "",
            city: a.city || "",
            district: a.district || "",
            zipCode: a.zipCode || "",
            address: a.address || "",
          }));
        })
        .catch(() => {});
    }

    setShowCustomerModal(false);
  };

  // Open product modal
  const handleOpenProductModal = () => {
    if (!selectedCustomer) {
      showErrorAlert("Select Customer", "Please select a customer first");
      return;
    }
    setShowProductModal(true);
    fetchProducts();
  };

  // Select product and show variant selection
  const handleSelectProduct = (product: ProductData) => {
    setSelectedProduct(product);
    setShowVariantSelection(true);
  };

  // Add variant to order
  const handleAddVariant = (variantId: string) => {
    if (!selectedProduct) return;

    const variant = selectedProduct.productVariantsData?.find(
      (v) => v._id === variantId,
    );

    if (!variant) return;

    // Check if variant already exists
    const existingItem = orderItems.find(
      (item) => item.variantId === variantId,
    );
    if (existingItem) {
      showErrorAlert(
        "Already Added",
        "This product variant is already in the order.",
      );
      setShowVariantSelection(false);
      setShowProductModal(false);
      setSelectedProduct(null);
      return;
    }

    const quantity = 1;
    const basePrice = variant.price[currency] || 0;

    // NOTE: Store all currency prices from variant (not just selected currency)
    const tempItem: IOrderDetail = {
      productId: selectedProduct._id,
      productName: selectedProduct.productName,
      categoryId: selectedProduct.categoryId,
      variantId: variant._id,
      variantName: variant.name,
      sku: variant.sku,
      quantity: quantity,
      stock: variant.stock,
      preOrder: selectedProduct.preOrder,
      originalPrice: variant.price, // All currencies from variant
      discountedPrice: null, // null when no discount
      discountPercentage: 0, // 0 when no discount
      image:
        variant.image ||
        selectedProduct.productMedia.find((m) => m.type === "image")!,
      subTotal: basePrice * quantity,
      moq: selectedProduct.moq,
    };

    setOrderItems([...orderItems, tempItem]);
    setShowVariantSelection(false);
    setShowProductModal(false);
    setSelectedProduct(null);
  };

  // Update item quantity
  const handleQuantityChange = (variantId: string, newQuantity: number) => {
    setOrderItems((items) =>
      items.map((item) => {
        if (item.variantId === variantId) {
          const price = item.discountedPrice
            ? item.discountedPrice[currency] || 0
            : item.originalPrice[currency] || 0;
          return {
            ...item,
            quantity: newQuantity,
            subTotal: price * newQuantity,
          };
        }
        return item;
      }),
    );
  };

  // Update item field (for table inputs)
  const updateItemField = (
    index: number,
    field: "originalPrice" | "discountPercentage" | "discountedPrice",
    value: any,
  ) => {
    const newItems = [...orderItems];
    const item = newItems[index];

    if (field === "originalPrice") {
      // NOTE: Update only the selected currency, keep other currencies intact
      if (!item.originalPrice) item.originalPrice = {};
      item.originalPrice[currency] = parseFloat(value) || 0;

      // Recalculate discount if exists
      if (item.discountPercentage && item.discountPercentage > 0) {
        const discountedPrice =
          item.originalPrice[currency] -
          (item.originalPrice[currency] * item.discountPercentage) / 100;
        if (!item.discountedPrice) item.discountedPrice = {};
        item.discountedPrice[currency] = discountedPrice;
        item.subTotal = discountedPrice * item.quantity;
      } else {
        // No discount - set to null and 0
        item.discountedPrice = null;
        item.discountPercentage = 0;
        item.subTotal = item.originalPrice[currency] * item.quantity;
      }
    } else if (field === "discountPercentage") {
      const discount = Math.max(0, Math.min(100, parseFloat(value) || 0));
      item.discountPercentage = discount;

      if (discount > 0) {
        const discountedPrice =
          item.originalPrice[currency] -
          (item.originalPrice[currency] * discount) / 100;
        if (!item.discountedPrice) item.discountedPrice = {};
        item.discountedPrice[currency] = discountedPrice;
        item.subTotal = discountedPrice * item.quantity;
      } else {
        // No discount - set to null and 0
        item.discountedPrice = null;
        item.discountPercentage = 0;
        item.subTotal = item.originalPrice[currency] * item.quantity;
      }
    } else if (field === "discountedPrice") {
      const discountedPrice = parseFloat(value) || 0;
      const originalPrice = item.originalPrice[currency];

      // Recalculate discount percentage
      if (
        originalPrice > 0 &&
        discountedPrice > 0 &&
        discountedPrice < originalPrice
      ) {
        if (!item.discountedPrice) item.discountedPrice = {};
        item.discountedPrice[currency] = discountedPrice;
        const discountAmount = originalPrice - discountedPrice;
        item.discountPercentage = (discountAmount / originalPrice) * 100;
        item.subTotal = discountedPrice * item.quantity;
      } else {
        // No valid discount - set to null and 0
        item.discountedPrice = null;
        item.discountPercentage = 0;
        item.subTotal = originalPrice * item.quantity;
      }
    }

    setOrderItems(newItems);
  };

  // Remove item
  const handleRemoveItem = (variantId: string) => {
    setOrderItems((items) =>
      items.filter((item) => item.variantId !== variantId),
    );
  };

  // Total promotion benefit (product + shipping) in the order currency
  const promotionDiscount = appliedPromotions.reduce(
    (s, ap) => s + (ap.productDiscount || 0) + (ap.shippingDiscount || 0),
    0,
  );

  // Calculate total
  const calculateTotal = () => {
    const subtotal = orderItems.reduce((sum, item) => sum + item.subTotal, 0);
    return subtotal + shippingCost - discountShipping - promotionDiscount;
  };

  // Build cart + customer context for the promotion engine
  const buildCart = (): EvaluationCart => {
    const items = orderItems.map((i) => ({
      productId: i.productId,
      variantId: i.variantId,
      categoryId: i.categoryId,
      quantity: i.quantity,
      unitPrice:
        (i.discountedPrice?.[currency] ?? i.originalPrice?.[currency]) || 0,
      subTotal: i.subTotal,
    }));
    return {
      items,
      subtotal: items.reduce((s, it) => s + it.subTotal, 0),
      shippingCost,
    };
  };

  const buildCustomer = (): EvaluationCustomer => ({
    userId: customerId,
    type: selectedCustomer?.role === "reseller" ? "RESELLER" : "RETAIL",
  });

  const handleApplyPromotion = (result: PromotionEvaluationSuccess) => {
    const promo = result.promotion;
    const gift = result.freeGift?.gifts?.[0];
    const entry: IAppliedPromotion = {
      promotionId: promo._id,
      code: promo.code,
      name: promo.name,
      trigger: promo.trigger,
      stackable: !!promo.stackable,
      rewardsSummary: summarizeBenefits(promo, currency),
      productDiscount: result.discount,
      shippingDiscount: result.shippingDiscount,
      freeGift: gift
        ? {
            productId: gift.productId,
            variantId: gift.variantId,
            variantName: gift.variantName,
            quantity: gift.quantity,
          }
        : null,
      discountCurrency: currency,
    };
    setAppliedPromotions((prev) => {
      const withoutSame = prev.filter((p) => p.code !== entry.code);
      // A non-stackable promo replaces everything; a stackable one keeps only
      // the other stackable promotions.
      if (!entry.stackable) return [entry];
      return [...withoutSame.filter((p) => p.stackable), entry];
    });
    showSuccessAlert("Applied", `${promo.code} applied`);
  };

  const handleRemovePromotion = (code: string) => {
    setAppliedPromotions((prev) => prev.filter((p) => p.code !== code));
  };

  // Re-run the engine whenever the cart moves, so a tiered promo applied at
  // 10 pcs upgrades itself once the order reaches 20. Keyed on a signature that
  // deliberately excludes the discount numbers — including them would make the
  // effect retrigger on its own result.
  const cartSignature = useMemo(
    () =>
      JSON.stringify({
        items: orderItems.map((i) => [i.variantId, i.quantity, i.subTotal]),
        shippingCost,
        currency,
        customerId,
        codes: appliedPromotions.map((p) => p.code).sort(),
      }),
    [orderItems, shippingCost, currency, customerId, appliedPromotions],
  );

  useEffect(() => {
    // No early exit on an empty promotion list: automatic promotions are
    // resolved here too, so a cart that just crossed a threshold gains one.
    if (orderItems.length === 0) return;
    let cancelled = false;
    (async () => {
      const { applied, dropped, changed } = await revalidateAppliedPromotions({
        applied: appliedPromotions,
        cart: buildCart(),
        customer: buildCustomer(),
        currency,
      });
      if (cancelled || !changed) return;
      setAppliedPromotions(applied);
      if (dropped.length > 0) {
        showErrorAlert(
          "Promotion removed",
          dropped.map((d) => `${d.code}: ${d.reason}`),
        );
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartSignature]);

  // Submit order
  const handleSubmit = async () => {
    if (!selectedCustomer) {
      showErrorAlert("Error", "Please select a customer");
      return;
    }

    if (orderItems.length === 0) {
      showErrorAlert("Error", "Please add at least one product");
      return;
    }

    // Validate all shipping address fields
    if (!shippingAddress.fullName) {
      showErrorAlert("Incomplete Address", "Please fill in Full Name");
      return;
    }

    if (!shippingAddress.email) {
      showErrorAlert("Incomplete Address", "Please fill in Email");
      return;
    }

    if (!shippingAddress.phone) {
      showErrorAlert("Incomplete Address", "Please fill in Phone");
      return;
    }

    if (!shippingAddress.country) {
      showErrorAlert("Incomplete Address", "Please fill in Country");
      return;
    }

    if (!shippingAddress.city) {
      showErrorAlert("Incomplete Address", "Please fill in City");
      return;
    }

    if (!shippingAddress.district) {
      showErrorAlert("Incomplete Address", "Please fill in District");
      return;
    }

    if (!shippingAddress.zipCode) {
      showErrorAlert("Incomplete Address", "Please fill in Zip Code");
      return;
    }

    if (!shippingAddress.address) {
      showErrorAlert("Incomplete Address", "Please fill in Street Address");
      return;
    }

    try {
      setSaving(true);

      // NOTE: For admin-created orders, we send customerId as userId
      // The API will use this customerId instead of session user ID
      const orderData: OrderForm & { userId?: string } = {
        orderDate: new Date(),
        invoiceNumber: `INV-${Date.now()}`, // Temporary, will be generated by backend
        totalAmount: orderItems.reduce((sum, item) => sum + item.subTotal, 0),
        status: "pending confirmation",
        orderType: selectedCustomer.role === "reseller" ? "B2B" : "B2C",
        shippingAddress,
        // Admin-created orders are deliveries; this form always collects a full
        // address. Pickup is only offered on the storefront for now.
        isPickup: false,
        orderDetails: orderItems,
        shippingCost,
        discountShipping,
        currency,
        appliedPromotions,
        promotionDiscount,
        userId: customerId, // Custom userId for admin-created orders
      };

      const response = await createData<OrderData, OrderForm>(
        "/api/admin/orders",
        orderData,
      );

      if (response.success) {
        showSuccessAlert("Success", "Order created successfully");
        router.push("/dashboard/orders");
      }
    } catch (error: any) {
      console.error("Failed to create order:", error);
      showErrorAlert("Error", error.message || "Failed to create order");
    } finally {
      setSaving(false);
    }
  };

  const filteredCustomers = customers.filter(
    (customer) =>
      customer.fullName
        .toLowerCase()
        .includes(customerSearchQuery.toLowerCase()) ||
      customer.email.toLowerCase().includes(customerSearchQuery.toLowerCase()),
  );

  if (loading && customers.length === 0) {
    return <LoadingPage />;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <Button variant="ghost" asChild>
          <Link href="/dashboard/orders">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Orders
          </Link>
        </Button>
      </div>

      <h1 className="text-2xl font-bold">Create New Order</h1>

      {/* Customer Selection */}
      <div className="bg-white rounded-xl shadow-sm border p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-2">
            <User className="w-5 h-5 text-primary" />
            <h2 className="text-xl font-semibold">Customer</h2>
          </div>
          <Button onClick={() => setShowCustomerModal(true)} size="sm">
            {selectedCustomer ? "Change Customer" : "Select Customer"}
          </Button>
        </div>

        {selectedCustomer ? (
          <div className="space-y-4">
            {/* Customer ID - Read-only display */}
            {/* <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
              <Label className="text-sm text-gray-600">Customer ID</Label>
              <p className="font-mono text-sm mt-1">{customerId}</p>
              <p className="text-xs text-gray-500 mt-1">
                This customer ID will be saved as userId in the order
              </p>
            </div> */}

            {/* Customer Info Grid */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 rounded-lg">
              <div>
                <Label className="text-sm text-gray-600">Name</Label>
                <p className="font-medium">{selectedCustomer.fullName}</p>
              </div>
              <div>
                <Label className="text-sm text-gray-600">Email</Label>
                <p className="font-medium">{selectedCustomer.email}</p>
              </div>
              <div>
                <Label className="text-sm text-gray-600">Role</Label>
                <p className="font-medium capitalize">
                  {selectedCustomer.role}
                </p>
              </div>
              <div>
                <Label className="text-sm text-gray-600 mb-2">Currency</Label>

                <Select
                  value={currency}
                  onValueChange={(value) => setCurrency(value as TCurrency)}
                >
                  <SelectTrigger className="w-full h-auto border-gray-300 focus:border-primary/80 focus:ring-primary/80">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="USD">USD</SelectItem>
                    <SelectItem value="SGD">SGD</SelectItem>
                    <SelectItem value="IDR">IDR</SelectItem>
                    <SelectItem value="HKD">HKD</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        ) : (
          <p className="text-gray-500 text-center py-4">
            No customer selected. Click "Select Customer" to choose one.
          </p>
        )}
      </div>

      {/* Shipping Address & Order Summary Grid */}
      {selectedCustomer && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Shipping Address */}
          <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex items-center space-x-2 mb-4">
              <MapPin className="w-5 h-5 text-primary" />
              <h2 className="text-xl font-semibold text-gray-900">
                Shipping Address
              </h2>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm font-medium text-gray-700 mb-2 flex items-center space-x-1">
                    <User className="w-4 h-4" />
                    <span>Full Name *</span>
                  </Label>
                  <Input
                    className="border-gray-300 focus:border-primary/80 focus:ring-primary/80 py-4"
                    required
                    onChange={(e) =>
                      setShippingAddress({
                        ...shippingAddress,
                        fullName: e.target.value,
                      })
                    }
                    value={shippingAddress.fullName}
                  />
                </div>

                <div>
                  <Label className="text-sm font-medium text-gray-700 mb-2 flex items-center space-x-1">
                    <Mail className="w-4 h-4" />
                    <span>Email *</span>
                  </Label>
                  <Input
                    type="email"
                    value={shippingAddress.email}
                    onChange={(e) =>
                      setShippingAddress({
                        ...shippingAddress,
                        email: e.target.value,
                      })
                    }
                    className="border-gray-300 focus:border-primary/80 focus:ring-primary/80 py-4"
                    required
                  />
                </div>

                <div>
                  <Label className="text-sm font-medium text-gray-700 mb-2 flex items-center space-x-1">
                    <Phone className="w-4 h-4" />
                    <span>Phone *</span>
                  </Label>
                  <Input
                    value={shippingAddress.phone}
                    onChange={(e) =>
                      setShippingAddress({
                        ...shippingAddress,
                        phone: e.target.value,
                      })
                    }
                    className="border-gray-300 focus:border-primary/80 focus:ring-primary/80 py-4"
                    required
                  />
                </div>

                <div>
                  <Label className="text-sm font-medium text-gray-700 mb-2 flex items-center space-x-1">
                    <MapPin className="w-4 h-4" />
                    <span>Country *</span>
                  </Label>
                  <Select
                    value={shippingAddress.country}
                    onValueChange={(value) =>
                      setShippingAddress({
                        ...shippingAddress,
                        country: value,
                      })
                    }
                    required
                  >
                    <SelectTrigger className="w-full p-4 h-auto border-gray-300 focus:border-primary/80 focus:ring-primary/80">
                      <SelectValue placeholder="Select your country" />
                    </SelectTrigger>
                    <SelectContent>
                      {countries.map((c) => (
                        <SelectItem key={c.code} value={c.country}>
                          {c.country}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label className="text-sm font-medium text-gray-700 mb-2">
                    City *
                  </Label>
                  <Input
                    value={shippingAddress.city}
                    onChange={(e) =>
                      setShippingAddress({
                        ...shippingAddress,
                        city: e.target.value,
                      })
                    }
                    className="border-gray-300 focus:border-primary/80 focus:ring-primary/80 py-4"
                    required
                  />
                </div>

                <div>
                  <Label className="text-sm font-medium text-gray-700 mb-2">
                    District *
                  </Label>
                  <Input
                    value={shippingAddress.district}
                    onChange={(e) =>
                      setShippingAddress({
                        ...shippingAddress,
                        district: e.target.value,
                      })
                    }
                    className="border-gray-300 focus:border-primary/80 focus:ring-primary/80 py-4"
                    required
                  />
                </div>

                <div>
                  <Label className="text-sm font-medium text-gray-700 mb-2">
                    Zip Code *
                  </Label>
                  <Input
                    value={shippingAddress.zipCode}
                    onChange={(e) =>
                      setShippingAddress({
                        ...shippingAddress,
                        zipCode: e.target.value,
                      })
                    }
                    className="border-gray-300 focus:border-primary/80 focus:ring-primary/80 py-4"
                    required
                  />
                </div>
              </div>

              <div>
                <Label className="text-sm font-medium text-gray-700 mb-2">
                  Street Address *
                </Label>
                <Textarea
                  value={shippingAddress.address}
                  onChange={(e) =>
                    setShippingAddress({
                      ...shippingAddress,
                      address: e.target.value,
                    })
                  }
                  className="border-gray-300 focus:border-primary/80 focus:ring-primary/80"
                  required
                />
              </div>
            </div>
          </div>

          {/* Order Summary */}
          <div className="bg-white rounded-xl shadow-sm border p-6">
            <div className="flex items-center space-x-2 mb-4">
              <Truck className="w-5 h-5 text-primary" />
              <h2 className="text-xl font-semibold">Order Summary</h2>
            </div>

            <div className="space-y-4">
              {/* Subtotal Display */}
              <div className="flex justify-between items-center pb-3 border-b border-gray-200">
                <span className="text-gray-600">Subtotal</span>
                <span className="font-semibold text-gray-900">
                  {currencyFormat(
                    orderItems.reduce((sum, item) => sum + item.subTotal, 0),
                    currency,
                  )}
                </span>
              </div>

              {/* Shipping Cost Input */}
              <div>
                <Label className="mb-2">Shipping Cost *</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={shippingCost}
                  onChange={(e) =>
                    setShippingCost(parseFloat(e.target.value) || 0)
                  }
                  className="border-gray-300 focus:border-primary/80 focus:ring-primary/80 py-4"
                />
              </div>

              {/* Discount Shipping Input */}
              <div>
                <Label className="mb-2">Discount Shipping</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={discountShipping}
                  onChange={(e) =>
                    setDiscountShipping(parseFloat(e.target.value) || 0)
                  }
                  className="border-gray-300 focus:border-primary/80 focus:ring-primary/80 py-4"
                />
              </div>

              {/* Promotion */}
              <div className="space-y-2 pt-3 border-t border-gray-200">
                <div className="flex items-center justify-between">
                  <Label>Promotion</Label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      if (orderItems.length === 0) {
                        showErrorAlert(
                          "No items",
                          "Add products before applying a promotion",
                        );
                        return;
                      }
                      setShowPromotionModal(true);
                    }}
                  >
                    <Ticket className="h-4 w-4 mr-1" /> Apply Promotion
                  </Button>
                </div>
                {appliedPromotions.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No promotion applied
                  </p>
                ) : (
                  <div className="space-y-2">
                    {appliedPromotions.map((ap) => (
                      <div
                        key={ap.code}
                        className="flex items-start justify-between rounded-md border p-2 bg-primary/5"
                      >
                        <div>
                          <p className="text-sm font-medium">
                            {ap.name}{" "}
                            <span className="font-mono text-xs">
                              ({ap.code})
                            </span>
                            {ap.trigger === "AUTOMATIC" && (
                              <span className="ml-1 text-xs text-green-700 font-medium">
                                Otomatis
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {ap.rewardsSummary}
                          </p>
                          {ap.freeGift && (
                            <p className="text-xs text-green-700">
                              Free gift: {ap.freeGift.variantName || "item"} ×{" "}
                              {ap.freeGift.quantity}
                            </p>
                          )}
                        </div>
                        {/* Automatic promotions apply themselves — removing one
                            here would only be undone on the next revalidation. */}
                        {ap.trigger !== "AUTOMATIC" && (
                          <button
                            type="button"
                            onClick={() => handleRemovePromotion(ap.code)}
                            className="p-1 text-red-500 hover:text-red-700"
                            title="Remove promotion"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {promotionDiscount > 0 && (
                <div className="flex justify-between items-center text-sm">
                  <span className="text-gray-600">Promotion discount</span>
                  <span className="font-semibold text-green-700">
                    - {currencyFormat(promotionDiscount, currency)}
                  </span>
                </div>
              )}

              {/* Total Display */}
              <div className="flex justify-between items-center pt-4 border-t border-gray-200">
                <span className="text-lg font-semibold text-gray-900">
                  Total
                </span>
                <span className="text-lg font-bold text-primary">
                  {currencyFormat(calculateTotal(), currency)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Order Items */}
      {selectedCustomer && (
        <div className="bg-white rounded-xl shadow-sm border p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="flex items-center space-x-2">
                <Package className="w-5 h-5 text-primary" />
                <h2 className="text-xl font-semibold">Order Items</h2>
              </div>
              <p className="text-gray-600 mt-1">
                {orderItems.length} item(s) in this order
              </p>
            </div>
            <Button onClick={handleOpenProductModal} size="sm">
              <Plus className="h-4 w-4 mr-2" />
              Add Product
            </Button>
          </div>

          {orderItems.length > 0 ? (
            <div className="overflow-x-auto rounded-xl">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600 tracking-wider">
                      Product
                    </th>
                    <th className="px-6 py-4 text-center text-sm font-semibold text-gray-600 tracking-wider">
                      Quantity
                    </th>
                    <th className="px-6 py-4 text-center text-sm font-semibold text-gray-600 tracking-wider">
                      Original Price
                    </th>
                    <th className="px-6 py-4 text-center text-sm font-semibold text-gray-600 tracking-wider">
                      Discount %
                    </th>
                    <th className="px-6 py-4 text-center text-sm font-semibold text-gray-600 tracking-wider">
                      Discounted Price
                    </th>
                    <th className="px-6 py-4 text-center text-sm font-semibold text-gray-600 tracking-wider">
                      Subtotal
                    </th>
                    <th className="px-6 py-4 text-center text-sm font-semibold text-gray-600 tracking-wider">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {orderItems.map((item, index) => (
                    <tr
                      key={item.variantId}
                      className="hover:bg-gray-50 transition-colors"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center space-x-3">
                          <div className="relative w-16 h-16 rounded-lg overflow-hidden border border-gray-200 flex-shrink-0">
                            <Image
                              src={item.image.imageUrl || "/placeholder.png"}
                              alt={item.productName}
                              fill
                              className="object-cover"
                              sizes="64px"
                            />
                          </div>
                          <div>
                            <p className="font-semibold text-sm mb-1">
                              {item.productName}
                            </p>
                            <p className="text-xs text-gray-500 mb-1.5">
                              SKU: {item.sku || "-"}
                            </p>
                            <span className="px-3 py-1 bg-gray-100 text-gray-700 rounded-full text-sm font-medium">
                              {item.variantName}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex justify-center">
                          <Input
                            type="number"
                            min="1"
                            className="border-gray-300 focus:border-primary/80 focus:ring-primary/80 py-4 min-w-[50px] max-w-[70px]"
                            value={item.quantity || 1}
                            onChange={(e) =>
                              handleQuantityChange(
                                item.variantId,
                                parseInt(e.target.value) || 1,
                              )
                            }
                          />
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex justify-center">
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            className="border-gray-300 focus:border-primary/80 focus:ring-primary/80 py-4 min-w-[90px] max-w-[120px]"
                            value={item.originalPrice[currency] || 0}
                            onChange={(e) =>
                              updateItemField(
                                index,
                                "originalPrice",
                                e.target.value,
                              )
                            }
                          />
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex justify-center">
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            max="100"
                            className="border-gray-300 focus:border-primary/80 focus:ring-primary/80 py-4 min-w-[90px] max-w-[120px]"
                            value={item.discountPercentage || 0}
                            onChange={(e) =>
                              updateItemField(
                                index,
                                "discountPercentage",
                                e.target.value,
                              )
                            }
                          />
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex justify-center">
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            className="border-gray-300 focus:border-primary/80 focus:ring-primary/80 py-4 min-w-[90px] max-w-[120px]"
                            value={item.discountedPrice?.[currency] || 0}
                            onChange={(e) =>
                              updateItemField(
                                index,
                                "discountedPrice",
                                e.target.value,
                              )
                            }
                          />
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex justify-center">
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            className="border-gray-300 focus:border-primary/80 focus:ring-primary/80 py-4 min-w-[90px] max-w-[120px]"
                            value={item.subTotal}
                            disabled
                          />
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex justify-center">
                          <button
                            onClick={() => handleRemoveItem(item.variantId)}
                            className="p-2 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors"
                            title="Delete item"
                          >
                            <Trash2 className="h-5 w-5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-gray-50 border-t-2 border-gray-300">
                  <tr>
                    <td
                      colSpan={5}
                      className="px-6 py-4 text-right font-semibold text-gray-900"
                    >
                      Total Amount:
                    </td>
                    <td className="px-6 py-4 text-right" colSpan={2}>
                      <span className="font-bold text-primary">
                        {currencyFormat(
                          orderItems.reduce(
                            (sum, item) => sum + item.subTotal,
                            0,
                          ),
                          currency,
                        )}
                      </span>
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          ) : (
            <p className="text-gray-500 text-center py-8">
              No items added. Click "Add Product" to start.
            </p>
          )}
        </div>
      )}

      {/* Action Buttons */}
      {selectedCustomer && (
        <div className="flex gap-4 justify-end">
          <Button
            variant="outline"
            onClick={() => router.push("/dashboard/orders")}
            disabled={saving}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={saving || orderItems.length === 0}
          >
            <Save className="h-4 w-4 mr-2" />
            {saving ? "Creating..." : "Create Order"}
          </Button>
        </div>
      )}

      {/* Customer Selection Modal */}
      <Dialog open={showCustomerModal} onOpenChange={setShowCustomerModal}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Select Customer</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Search by name or email..."
                value={customerSearchQuery}
                onChange={(e) => setCustomerSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>

            <div className="space-y-2 max-h-96 overflow-y-auto">
              {filteredCustomers.map((customer) => (
                <div
                  key={customer._id}
                  onClick={() => handleSelectCustomer(customer)}
                  className="p-4 border rounded-lg hover:bg-gray-50 cursor-pointer transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-semibold">{customer.fullName}</h3>
                      <p className="text-sm text-gray-500">{customer.email}</p>
                      <p className="text-sm text-gray-500">
                        {customer.phoneNumber}
                      </p>
                    </div>
                    <span className="px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-sm font-medium capitalize">
                      {customer.role}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Product Selection Modal */}
      <ProductSelectorModal
        isOpen={showProductModal}
        onClose={() => setShowProductModal(false)}
        products={products}
        onSelectProduct={handleSelectProduct}
        loadingProducts={loading}
      />

      {/* Variant Selection Modal */}
      <VariantSelectorModal
        isOpen={showVariantSelection}
        onClose={() => setShowVariantSelection(false)}
        product={selectedProduct}
        onSelectVariant={handleAddVariant}
        currency={currency}
      />

      {/* Promotion Selection Modal */}
      <PromotionSelectorModal
        isOpen={showPromotionModal}
        onClose={() => setShowPromotionModal(false)}
        cart={buildCart()}
        customer={buildCustomer()}
        currency={currency}
        appliedCodes={appliedPromotions.map((p) => p.code)}
        onApply={handleApplyPromotion}
      />
    </div>
  );
}
