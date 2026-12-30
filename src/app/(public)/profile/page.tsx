"use client";

import { useEffect, useState } from "react";
import { signOut, useSession } from "next-auth/react";
import { useT } from "@/context/LanguageContext";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  User,
  Save,
  Mail,
  Phone,
  Building2,
  Globe,
  LogOut,
} from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { showConfirmAlert, showErrorAlert, showSuccessAlert } from "@/lib/helpers/sweetalert2";
import Link from "next/link";
import WaVerifyBanner from "@/components/auth/wa-verify-banner";

interface UserProfile {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  role: string;
  accountType: "B2C" | "B2B";
  businessName?: string;
  businessType?: string;
  taxId?: string;
  /** LL-046: linked to the shop's (Buloo) customer, so the number is locked */
  bulooLinked?: boolean;
  address?: {
    fullName: string;
    phone: string;
    address: string;
    city: string;
    district: string;
    zipCode: string;
    country: string;
  };
}

export default function ProfilePage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const t = useT();

  const handleSignOut = async () => {
    const result = await showConfirmAlert(t("menu.logoutConfirm"), t("menu.logoutYes"), { title: t("co.sure"), cancel: t("co.cancel") });
    if (result.isConfirmed) {
      localStorage.removeItem("variantRows");
      localStorage.removeItem("cartItem");
      await signOut({ callbackUrl: "/login" });
    }
  };
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);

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

  // Helper function to update profile fields
  const updateProfile = (field: keyof UserProfile, value: any) => {
    if (profile) {
      setProfile({ ...profile, [field]: value });
    }
  };

  // Helper function to update address fields
  const updateAddress = (field: string, value: string) => {
    if (profile) {
      setProfile({
        ...profile,
        address: {
          fullName: profile.address?.fullName || "",
          phone: profile.address?.phone || "",
          address: profile.address?.address || "",
          city: profile.address?.city || "",
          district: profile.address?.district || "",
          zipCode: profile.address?.zipCode || "",
          country: profile.address?.country || "Indonesia",
          ...profile.address,
          [field]: value,
        },
      });
    }
  };

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login");
    } else if (status === "authenticated") {
      fetchProfile();
    }
  }, [status, router]);

  const fetchProfile = async () => {
    try {
      const response = await fetch("/api/public/profile");
      const result = await response.json();

      if (result.success) {
        setProfile(result.data);
      }
    } catch (error) {
      console.error("Error fetching profile:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleProfileUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const response = await fetch("/api/public/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profile),
      });

      const result = await response.json();

      if (result.success) {
        showSuccessAlert(undefined, t("prof.saved"));
      } else {
        showErrorAlert(undefined, t(result.code === "not_linked" ? "pets.notLinked" : result.code === "buloo_unavailable" ? "pets.errBuloo" : result.code ? "prof.check" : "prof.failed"));
      }
    } catch (error) {
      console.error("Error updating profile:", error);
      showErrorAlert(undefined, t("prof.failed"));
    } finally {
      setSaving(false);
    }
  };

  if (status === "loading" || loading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="flex justify-center items-center min-h-[400px]">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
        </div>
      </div>
    );
  }

  if (!profile) {
    return null;
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      <WaVerifyBanner phone={(profile as any).phoneNumber || ""} />
      {/* Header */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">{t("prof.title")}</h1>
          <p className="text-muted-foreground mt-1">
            {t("prof.lead")}
          </p>
        </div>
      </div>

      <Card>
        <CardContent className="p-4 sm:p-6">
          <form onSubmit={handleProfileUpdate} className="space-y-6">
            {/* Profile Information Section */}
            <div>
              <h3 className="text-lg font-semibold mb-4">
                {profile.accountType === "B2B"
                  ? t("prof.business")
                  : t("prof.personal")}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Name */}
                <div className="space-y-2">
                  <Label htmlFor="name">
                    {profile.accountType === "B2B"
                      ? t("prof.contact")
                      : t("prof.name")}
                  </Label>
                  <div className="relative">
                    <User className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="name"
                      value={profile.name || ""}
                      onChange={(e) => updateProfile("name", e.target.value)}
                      className="pl-10 border-gray-300 focus:border-primary/80 focus:ring-primary/80"
                      required
                    />
                  </div>
                </div>

                {/* Phone */}
                <div className="space-y-2">
                  <Label htmlFor="phone">{t("prof.phone")}</Label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="phone"
                      value={profile.phone || ""}
                      onChange={(e) => updateProfile("phone", e.target.value)}
                      disabled={!!profile.bulooLinked}
                      aria-describedby={profile.bulooLinked ? "phone-locked" : undefined}
                      className="pl-10 border-gray-300 focus:border-primary/80 focus:ring-primary/80"
                    />
                  </div>
                  {profile.bulooLinked && (
                    <p id="phone-locked" className="text-xs text-muted-foreground">
                      {t("prof.phoneLocked")}
                    </p>
                  )}
                </div>

                {/* Email */}
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="email"
                      type="email"
                      value={profile.email}
                      className="pl-10 bg-muted border-gray-300 focus:border-primary/80 focus:ring-primary/80"
                      disabled
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {t("prof.emailLocked")}
                  </p>
                </div>

                {/* Account Type */}
                <div className="space-y-2">
                  <Label>{t("prof.type")}</Label>
                  <Input
                    value={profile.accountType}
                    className="bg-muted border-gray-300 focus:border-primary/80 focus:ring-primary/80"
                    disabled
                  />
                  <p className="text-xs text-muted-foreground">
                    {t("prof.typeLocked")}
                  </p>
                </div>
              </div>

              {/* B2B Specific Fields */}
              {profile.accountType === "B2B" && (
                <>
                  <Separator className="my-6" />
                  <h3 className="text-lg font-semibold mb-4">
                    {t("prof.bizDetails")}
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="businessName">{t("prof.bizName")}</Label>
                      <div className="relative">
                        <Building2 className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                        <Input
                          id="businessName"
                          value={profile.businessName || ""}
                          onChange={(e) =>
                            updateProfile("businessName", e.target.value)
                          }
                          className="pl-10 border-gray-300 focus:border-primary/80 focus:ring-primary/80"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="businessType">{t("prof.bizType")}</Label>
                      <Select
                        value={profile.businessType || ""}
                        onValueChange={(value) =>
                          updateProfile("businessType", value)
                        }
                      >
                        <SelectTrigger className="border-gray-300 focus:border-primary/80 focus:ring-primary/80 w-full">
                          <SelectValue placeholder={t("prof.bizTypePh")} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="retail">Retail</SelectItem>
                          <SelectItem value="wholesale">Wholesale</SelectItem>
                          <SelectItem value="distributor">
                            Distributor
                          </SelectItem>
                          <SelectItem value="online-store">
                            Online Store
                          </SelectItem>
                          <SelectItem value="pet-shop">Pet Shop</SelectItem>
                          <SelectItem value="other">Other</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="taxId">
                        {t("prof.tax")}
                      </Label>
                      <div className="relative">
                        <Globe className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                        <Input
                          id="taxId"
                          value={profile.taxId || ""}
                          onChange={(e) =>
                            updateProfile("taxId", e.target.value)
                          }
                          className="pl-10 border-gray-300 focus:border-primary/80 focus:ring-primary/80"
                          placeholder={t("prof.optional")}
                        />
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>

            <Separator className="my-6" />

            {/* Shipping Address Section */}
            <div>
              <h3 className="text-lg font-semibold mb-4">{t("prof.ship")}</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Address */}
                <div className="space-y-2 md:col-span-2">
                  <Label htmlFor="addressStreet">{t("prof.street")}</Label>
                  <Textarea
                    id="addressStreet"
                    value={profile.address?.address || ""}
                    onChange={(e) => updateAddress("address", e.target.value)}
                    className="border-gray-300 focus:border-primary/80 focus:ring-primary/80 rounded-md p-2 w-full"
                  />
                </div>

                {/* District */}
                <div className="space-y-2">
                  <Label htmlFor="addressDistrict">{t("prof.district")}</Label>
                  <Input
                    id="addressDistrict"
                    value={profile.address?.district || ""}
                    onChange={(e) => updateAddress("district", e.target.value)}
                    className="border-gray-300 focus:border-primary/80 focus:ring-primary/80"
                  />
                </div>

                {/* City */}
                <div className="space-y-2">
                  <Label htmlFor="addressCity">{t("prof.city")}</Label>
                  <Input
                    id="addressCity"
                    value={profile.address?.city || ""}
                    onChange={(e) => updateAddress("city", e.target.value)}
                    className="border-gray-300 focus:border-primary/80 focus:ring-primary/80"
                  />
                </div>

                {/* Zip Code */}
                <div className="space-y-2">
                  <Label htmlFor="addressZipCode">{t("prof.zip")}</Label>
                  <Input
                    id="addressZipCode"
                    value={profile.address?.zipCode || ""}
                    onChange={(e) => updateAddress("zipCode", e.target.value)}
                    className="border-gray-300 focus:border-primary/80 focus:ring-primary/80"
                  />
                </div>

                {/* Country */}
                <div className="space-y-2">
                  <Label htmlFor="addressCountry">{t("prof.country")}</Label>
                  <Select
                    value={profile.address?.country}
                    onValueChange={(value) => updateAddress("country", value)}
                  >
                    <SelectTrigger className="w-full py-4 h-auto border-gray-300 rounded-lg focus:ring-2 focus:ring-primary/80 focus:border-primary/80">
                      <SelectValue placeholder={t("prof.countryPh")} />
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
              </div>
            </div>

            <div className="flex flex-col-reverse gap-3 pt-4 sm:flex-row sm:justify-between">
              <Button
                type="button"
                variant="outline"
                className="px-6 w-full sm:w-auto"
                asChild
              >
                <Link href="/">{t("prof.cancel")}</Link>
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="gap-2 cursor-pointer w-full sm:w-auto"
              >
                <Save className="h-4 w-4" />
                {saving ? t("common.saving") : t("prof.save")}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Log out lives in Profile (Pawship menu baru): the phone menu no longer lists it */}
      <button
        type="button"
        onClick={handleSignOut}
        className="mt-6 flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-line bg-white text-[15px] font-bold text-coral-dark sm:w-auto sm:px-8"
      >
        <LogOut className="size-[18px]" strokeWidth={2} /> {t("menu.logout")}
      </button>
    </div>
  );
}
