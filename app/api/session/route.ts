import { NextRequest, NextResponse } from "next/server";
import { randomBytes, createHash } from "crypto";
import { prisma } from "@/lib/prisma";



const SESSION_COOKIE = "blinddate_session";
const SESSION_DURATION = 30 * 24 * 60 * 60;

const ALLOWED_GENDERS = [
  "Male",
  "Female",
  "Non-binary",
  "Other",
];

const ALLOWED_INTERESTS = [
  "Male",
  "Female",
  "Non-binary",
  "Everyone",
];

const ALLOWED_CONNECTIONS = [
  "Casual Dating",
  "Hookups",
  "Short-term",
  "Long-term",
  "Marriage",
  "Friendship",
  "Exploring",
  "Monogamy",
  "Ethical Non-monogamy",
];

const ALLOWED_DISTANCES = [5, 10, 25, 50, 100, 500, 10000];

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Read registration information
    const age = Number(body.age);
    const minAge = Number(body.minAge);
    const maxAge = Number(body.maxAge);
    const maxDistanceKm = Number(body.distance);

    const gender =
      typeof body.gender === "string" ? body.gender.trim() : "";

    const interestedIn =
      typeof body.interestedIn === "string"
        ? body.interestedIn.trim()
        : "";

    const city =
      typeof body.location === "string"
        ? body.location.trim()
        : "";

    const connectionTypes = Array.isArray(body.relationship)
      ? body.relationship
      : [];

    // Validate current age
    if (!Number.isInteger(age) || age < 18 || age > 120) {
      return NextResponse.json(
        { error: "You must be at least 18 years old to join." },
        { status: 400 }
      );
    }

    // Validate preferred age range
    if (
      !Number.isInteger(minAge) ||
      !Number.isInteger(maxAge) ||
      minAge < 18 ||
      maxAge > 120 ||
      minAge > maxAge
    ) {
      return NextResponse.json(
        { error: "Please enter a valid preferred age range." },
        { status: 400 }
      );
    }

    // Validate gender
    if (!ALLOWED_GENDERS.includes(gender)) {
      return NextResponse.json(
        { error: "Please select a valid gender." },
        { status: 400 }
      );
    }

    // Validate interested gender
    if (!ALLOWED_INTERESTS.includes(interestedIn)) {
      return NextResponse.json(
        { error: "Please select who you are interested in." },
        { status: 400 }
      );
    }

    // Validate city
    if (city.length < 2 || city.length > 100) {
      return NextResponse.json(
        { error: "Please enter a valid city." },
        { status: 400 }
      );
    }

    // Validate distance
    if (
      !Number.isInteger(maxDistanceKm) ||
      !ALLOWED_DISTANCES.includes(maxDistanceKm)
    ) {
      return NextResponse.json(
        { error: "Please select a valid distance." },
        { status: 400 }
      );
    }

    // Validate connection preferences
    if (
      connectionTypes.length === 0 ||
      connectionTypes.some(
        (type: unknown) =>
          typeof type !== "string" ||
          !ALLOWED_CONNECTIONS.includes(type)
      )
    ) {
      return NextResponse.json(
        { error: "Please select at least one valid connection type." },
        { status: 400 }
      );
    }

    // Generate secure anonymous session token
    const sessionToken = randomBytes(32).toString("hex");

    // Store only the hash in the database
    const tokenHash = hashToken(sessionToken);

    // Set expiry
    const expiresAt = new Date(
      Date.now() + SESSION_DURATION * 1000
    );

    // Save session and preferences
    await prisma.anonymousSession.create({
      data: {
        tokenHash,
        expiresAt,

        preferences: {
          create: {
            age,
            gender,
            interestedIn,
            minAge,
            maxAge,
            city,
            maxDistanceKm,
            connectionTypes,
          },
        },
      },
    });

    // Create response
    const response = NextResponse.json(
      {
        success: true,
        message: "Your anonymous account has been created.",
      },
      { status: 201 }
    );

    // Set authentication cookie
    response.cookies.set({
      name: SESSION_COOKIE,
      value: sessionToken,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_DURATION,
    });

    return response;
  } catch (error) {
    console.error("Registration error:", error);

    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }
}