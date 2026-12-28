"use client";
import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import ProfileForm from "@/components/admin/users/profile-form";
import { getById } from "@/lib/apiService";
import { UserData } from "@/lib/types/user";
import LoadingPage from "@/components/loading";
import { showErrorAlert, showSuccessAlert } from "@/lib/helpers/sweetalert2";
import ErrorPage from "@/components/admin/error-page";

export default function UpdateProfilePage() {
  const params = useParams();
  const router = useRouter();
  const userId = params.id as string;

  const [user, setUser] = useState<UserData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    fetchUser();
  }, [userId]);

  // LL-046 (BULOO_DATA_SOURCE=buloo): a linked retail customer's profile is read from Buloo, read-only here
  const [buloo, setBuloo] = useState<{ fullName: string; address: Record<string, string>; unavailable: boolean } | null>(null);

  const fetchUser = async () => {
    try {
      setLoading(true);
      const response = await getById<UserData>("/api/admin/users", userId);
      if (response.data) {
        setUser(response.data);
        if (response.data.role === "retail") {
          const p = await fetch(`/api/admin/users/${userId}/profile`).then((r) => r.json()).catch(() => null);
          if (p?.data?.bulooManaged) {
            setBuloo({ fullName: p.data.fullName, address: p.data.retailProfile?.shippingAddress || {}, unavailable: !!p.data.bulooUnavailable });
          }
        }
      }
    } catch (error: any) {
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (profileData: any) => {
    try {
      setIsSubmitting(true);

      const payload =
        user?.role === "reseller"
          ? { resellerProfile: profileData }
          : { retailProfile: profileData };

      const response = await fetch(`/api/admin/users/${userId}/profile`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (result.success) {
        showSuccessAlert(
          "Success",
          result.message || "Profile updated successfully"
        );
        router.push("/dashboard/users");
      } else {
        showErrorAlert("Error", result.message || "Failed to update profile");
      }
    } catch (error: any) {
      showErrorAlert("Error", error.message || "An error occurred");
    } finally {
      setIsSubmitting(false);
    }
  };

  //   if (loading) {
  //     return <LoadingPage />;
  //   }

  //   if (!user) {
  //     return (
  //       <div className="p-8 text-center">
  //         <p className="text-red-500">User not found</p>
  //       </div>
  //     );
  //   }

  //   if (user.role === "admin") {
  //     return (
  //       <div className="p-8 text-center">
  //         <p className="text-gray-600">Admin users do not have profiles</p>
  //         <Button
  //           onClick={() => router.push("/dashboard/users")}
  //           className="mt-4 cursor-pointer"
  //         >
  //           Back to Users
  //         </Button>
  //       </div>
  //     );
  //   }

  return (
    <div>
      <div className="mb-6 space-y-2">
        <h1 className="text-3xl font-playfair font-bold text-foreground">
          Form Update Profile
        </h1>
        <p className="text-muted-foreground text-lg">
          Update user profile data
        </p>
      </div>

      {loading ? (
        <LoadingPage />
      ) : error ? (
        <ErrorPage errorMessage={error} url="/dashboard/users" />
      ) : buloo ? (
        <div className="max-w-xl space-y-3 rounded-lg border p-5">
          <p className="font-semibold">{buloo.fullName}</p>
          {buloo.unavailable ? (
            <p className="text-sm text-muted-foreground">Buloo cannot be read right now. Try again later.</p>
          ) : (
            <dl className="grid grid-cols-[120px_1fr] gap-y-1 text-sm">
              {(["address", "district", "city", "zipCode", "country"] as const).map((k) => (
                <div key={k} className="contents">
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd>{buloo.address[k] || "-"}</dd>
                </div>
              ))}
            </dl>
          )}
          <p className="text-sm text-muted-foreground">
            This retail customer&apos;s profile is managed in Buloo (the store system). Change it in Buloo; this page is read-only.
          </p>
        </div>
      ) : (
        <ProfileForm
          userId={userId}
          role={user?.role as "reseller" | "retail"}
          initialData={
            user?.role === "reseller"
              ? user?.resellerProfile
              : user?.retailProfile
          }
          onSubmit={handleSubmit}
          isLoading={isSubmitting}
        />
      )}
    </div>
  );
}
