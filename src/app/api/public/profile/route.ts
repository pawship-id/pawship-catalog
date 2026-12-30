import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import dbConnect from "@/lib/mongodb";
import User from "@/lib/models/User";
import { addressLine, ensureBulooLinked, syncProfileWithBuloo, updateBulooCustomer } from "@/lib/buloo";
import { dataSource } from "@/lib/buloo-rules";
import { readBulooProfile, updateBulooProfile } from "@/lib/buloo-profile";

/** BULOO_DATA_SOURCE=buloo: saves wait for Buloo (writes may take up to 25 s), so Vercel must not cut the function first */
export const maxDuration = 30;

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || !session.user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 },
      );
    }

    await dbConnect();

    const user = await User.findById(session.user.id)
      .select("-password")
      .populate("resellerCategoryId");

    if (!user) {
      return NextResponse.json(
        { success: false, message: "User not found" },
        { status: 404 },
      );
    }

    // BULOO_DATA_SOURCE=buloo: a retail profile is read from Buloo only (PLAN §3b)
    const fromBuloo = dataSource() === "buloo" && user.role === "retail" && !!user.bulooCustomerId;
    let bulooProfile: Awaited<ReturnType<typeof readBulooProfile>> | null = null;
    if (fromBuloo) {
      bulooProfile = await readBulooProfile(user);
      user.fullName = bulooProfile.name;
    } else if (user.role === "retail" && user.bulooCustomerId) {
      // LL-046 §5a: the name follows Buloo (the shop's system); changes that failed earlier are sent first
      const fresh = await syncProfileWithBuloo(user);
      if (fresh) user.fullName = fresh;
    }

    // Get address based on role
    let address = null;
    if (bulooProfile) {
      address = bulooProfile.address;
    } else if (user.role === "retail" && user.retailProfile?.shippingAddress) {
      address = user.retailProfile.shippingAddress;
    } else if (
      user.role === "reseller" &&
      user.resellerProfile?.shippingAddress
    ) {
      address = user.resellerProfile.shippingAddress;
    }

    // Get reseller category info if user is reseller
    let resellerCategory = null;
    if (user.role === "reseller" && user.resellerCategoryId) {
      resellerCategory = {
        _id: (user.resellerCategoryId as any)._id,
        name: (user.resellerCategoryId as any).resellerCategoryName,
        currency: (user.resellerCategoryId as any).currency,
      };
    }

    return NextResponse.json({
      success: true,
      data: {
        _id: user._id,
        name: user.fullName,
        email: user.email,
        phone: user.phoneNumber,
        role: user.role,
        accountType: user.role === "reseller" ? "B2B" : "B2C",
        businessName: user.resellerProfile?.businessName,
        businessType: user.resellerProfile?.businessType,
        taxId: user.resellerProfile?.taxLegalInfo,
        address: address,
        resellerCategory: resellerCategory,
        // LL-046: linked to the shop's customer; the WhatsApp number can then only be changed by Pawship
        bulooLinked: !!user.bulooCustomerId,
        // Buloo could not be read: the name is the website copy and the address is missing for now
        ...(bulooProfile?.unavailable ? { bulooUnavailable: true } : {}),
      },
    });
  } catch (error) {
    console.error("Error fetching profile:", error);
    return NextResponse.json(
      { success: false, message: "Internal server error" },
      { status: 500 },
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || !session.user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 },
      );
    }

    const body = await req.json();

    await dbConnect();

    const user = await User.findById(session.user.id);

    if (!user) {
      return NextResponse.json(
        { success: false, message: "User not found" },
        { status: 404 },
      );
    }

    // BULOO_DATA_SOURCE=buloo: a retail profile lives in Buloo only (PLAN §2b, §2e)
    if (dataSource() === "buloo" && user.role === "retail") {
      if (!user.bulooCustomerId) {
        await ensureBulooLinked(String(user._id)).catch(() => {});
        const again = await User.findById(user._id).select("bulooCustomerId");
        if (!again?.bulooCustomerId) {
          return NextResponse.json(
            { success: false, code: "not_linked", message: "Your account is still being connected to Pawship's records. Please try again in a few minutes." },
            { status: 409 },
          );
        }
        user.bulooCustomerId = again.bulooCustomerId;
      }
      const r = await updateBulooProfile(user, body);
      return NextResponse.json(r.body, { status: r.status });
    }

    const before = { fullName: user.fullName, address: addressLine(user.retailProfile?.shippingAddress) };
    const linked = user.role === "retail" && !!user.bulooCustomerId;

    // Update basic fields
    if (typeof body.name === "string" && body.name.trim()) user.fullName = body.name.trim();
    // LL-046 §5b: Buloo finds the customer by this number and its API cannot change it, so it is locked once linked
    if (!linked && body.phone !== undefined) user.phoneNumber = body.phone;

    // Update B2B fields if account type is B2B
    if (body.accountType === "B2B" && user.role === "reseller") {
      if (!user.resellerProfile) {
        user.resellerProfile = {};
      }
      user.resellerProfile.businessName = body.businessName;
      user.resellerProfile.businessType = body.businessType;
      user.resellerProfile.taxLegalInfo = body.taxId;
    }

    // Update address based on role
    if (body.address) {
      if (user.role === "retail") {
        if (!user.retailProfile) {
          user.retailProfile = {};
        }
        user.retailProfile.shippingAddress = body.address;
      } else if (user.role === "reseller") {
        if (!user.resellerProfile) {
          user.resellerProfile = {};
        }
        user.resellerProfile.shippingAddress = body.address;
      }
    }

    await user.save({ validateBeforeSave: false });

    // LL-046 §5b: name + address (one line) → Buloo. Never fails the request; sent again on the next profile open.
    if (linked) {
      const address = addressLine(user.retailProfile?.shippingAddress);
      await updateBulooCustomer(user.bulooCustomerId!, {
        name: user.fullName !== before.fullName ? user.fullName : undefined,
        address: address && address !== before.address ? address : undefined,
      }).catch(async (e) => {
        console.warn("[buloo] update customer:", e?.message);
        await User.updateOne({ _id: user._id }, { $set: { bulooSyncPending: true } });
      });
    }

    const updatedUser = await User.findById(session.user.id).select(
      "-password",
    );

    return NextResponse.json({
      success: true,
      message: "Profile updated successfully",
      data: updatedUser,
    });
  } catch (error) {
    console.error("Error updating profile:", error);
    return NextResponse.json(
      { success: false, message: "Internal server error" },
      { status: 500 },
    );
  }
}
