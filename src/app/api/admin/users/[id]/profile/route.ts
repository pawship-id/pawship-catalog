import User from "@/lib/models/User";
import dbConnect from "@/lib/mongodb";
import { NextRequest, NextResponse } from "next/server";
import { dataSource } from "@/lib/buloo-rules";
import { readBulooProfile } from "@/lib/buloo-profile";

/** BULOO_DATA_SOURCE=buloo: a linked retail customer's profile lives in Buloo; the website admin only reads it (PLAN §9 no. 6). */
const bulooManaged = (user: any) => dataSource() === "buloo" && user?.role === "retail" && !!user?.bulooCustomerId;

interface Context {
  params: Promise<{ id: string }>;
}

export async function PUT(req: NextRequest, { params }: Context) {
  await dbConnect();

  try {
    const { id } = await params;
    const body = await req.json();

    const user = await User.findById(id);

    if (!user) {
      return NextResponse.json(
        { success: false, message: "User not found" },
        { status: 404 }
      );
    }

    if (bulooManaged(user)) {
      return NextResponse.json(
        { success: false, message: "This customer's profile is managed in Buloo. Change it there." },
        { status: 409 }
      );
    }

    // Update profile based on role
    if (user.role === "reseller") {
      user.resellerProfile = body.resellerProfile;
    } else if (user.role === "retail") {
      user.retailProfile = body.retailProfile;
    } else {
      return NextResponse.json(
        { success: false, message: "Admin role does not have profile" },
        { status: 400 }
      );
    }

    await user.save();

    return NextResponse.json(
      {
        success: true,
        data: user,
        message: "Profile updated successfully",
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.log(error, "function PUT /api/admin/users/[id]/profile/route.ts");

    let errorMsg: string | string[];

    if (error.name === "ValidationError") {
      errorMsg = Object.values(error.errors).map((err: any) => err.message);
    } else if (error.name === "MongooseError") {
      errorMsg = error.message;
    } else {
      errorMsg = "Failed to update profile";
    }

    return NextResponse.json(
      {
        success: false,
        message: errorMsg,
      },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest, { params }: Context) {
  await dbConnect();

  try {
    const { id } = await params;

    const user = await User.findById(id).select(
      "fullName email role resellerProfile retailProfile bulooCustomerId"
    );

    if (!user) {
      return NextResponse.json(
        { success: false, message: "User not found" },
        { status: 404 }
      );
    }

    if (bulooManaged(user)) {
      const p = await readBulooProfile(user as any);
      return NextResponse.json(
        {
          success: true,
          data: {
            _id: user._id,
            fullName: p.name,
            email: user.email,
            role: user.role,
            retailProfile: { shippingAddress: p.address || {} },
            bulooManaged: true,
            bulooUnavailable: !!p.unavailable,
          },
        },
        { status: 200 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        data: user,
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.log(error, "function GET /api/admin/users/[id]/profile/route.ts");

    return NextResponse.json(
      {
        success: false,
        message: "Failed to fetch user profile",
      },
      { status: 500 }
    );
  }
}
