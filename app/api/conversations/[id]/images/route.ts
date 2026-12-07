import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "crypto";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedSession } from "@/lib/auth";

const BUCKET = "chat-images";
const MAX_SIZE = 8 * 1024 * 1024;
const SIGNED_URL_EXPIRY = 60 * 60;

type RouteContext = {
  params: Promise<{ id: string }>;
};

const allowedTypes: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

// Validate actual image file signatures.
function validImageSignature(
  bytes: Buffer,
  mimeType: string
): boolean {
  if (mimeType === "image/jpeg") {
    return (
      bytes[0] === 0xff &&
      bytes[1] === 0xd8 &&
      bytes[2] === 0xff
    );
  }

  if (mimeType === "image/png") {
    return bytes.subarray(0, 8).equals(
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
    );
  }

  if (mimeType === "image/webp") {
    return (
      bytes.toString("ascii", 0, 4) === "RIFF" &&
      bytes.toString("ascii", 8, 12) === "WEBP"
    );
  }

  return false;
}

export async function POST(
  request: NextRequest,
  context: RouteContext
) {
  let uploadedPath: string | null = null;

  let supabase:
    | ReturnType<typeof createClient>
    | null = null;

  try {
    // ----------------------------------
    // 1. AUTHENTICATION
    // ----------------------------------

    const session = await getAuthenticatedSession();

    if (!session) {
      return NextResponse.json(
        { error: "Please sign in again." },
        { status: 401 }
      );
    }

    // ----------------------------------
    // 2. SUPABASE CONFIGURATION
    // ----------------------------------

    const supabaseUrl = process.env.SUPABASE_URL;
    const serviceRoleKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceRoleKey) {
      console.error(
        "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY."
      );

      return NextResponse.json(
        { error: "Supabase Storage configuration is missing." },
        { status: 500 }
      );
    }

    supabase = createClient(
      supabaseUrl,
      serviceRoleKey
    );

    // ----------------------------------
    // 3. CONVERSATION ID
    // ----------------------------------

    const { id } = await context.params;

    if (!id) {
      return NextResponse.json(
        { error: "Invalid conversation." },
        { status: 400 }
      );
    }

    // ----------------------------------
    // 4. READ IMAGE FROM FORM DATA
    // ----------------------------------

    const formData = await request.formData();

    // Accept both frontend field names.
    const file =
      formData.get("file") ??
      formData.get("image");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please select an image." },
        { status: 400 }
      );
    }

    // ----------------------------------
    // 5. IMAGE VALIDATION
    // ----------------------------------

    if (!allowedTypes[file.type]) {
      return NextResponse.json(
        {
          error: "Only JPEG, PNG and WebP images are supported.",
        },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_SIZE) {
      return NextResponse.json(
        { error: "Image must be smaller than 8 MB." },
        { status: 400 }
      );
    }

    const bytes = Buffer.from(
      await file.arrayBuffer()
    );

    if (!validImageSignature(bytes, file.type)) {
      return NextResponse.json(
        { error: "Invalid image file." },
        { status: 400 }
      );
    }

    // ----------------------------------
    // 6. VERIFY CONVERSATION
    // ----------------------------------

    const conversation =
      await prisma.conversation.findFirst({
        where: {
          id,
          status: "ACTIVE",
          OR: [
            { participantAId: session.id },
            { participantBId: session.id },
          ],
        },
        select: {
          id: true,
          participantAId: true,
          participantBId: true,
        },
      });

    if (!conversation) {
      return NextResponse.json(
        {
          error: "Conversation not found or has ended.",
        },
        { status: 404 }
      );
    }

    const otherId =
      conversation.participantAId === session.id
        ? conversation.participantBId
        : conversation.participantAId;

    // ----------------------------------
    // 7. CHECK BLOCKING
    // ----------------------------------

    const block = await prisma.block.findFirst({
      where: {
        OR: [
          {
            blockerId: session.id,
            blockedId: otherId,
          },
          {
            blockerId: otherId,
            blockedId: session.id,
          },
        ],
      },
    });

    if (block) {
      return NextResponse.json(
        { error: "Image sharing is unavailable." },
        { status: 403 }
      );
    }

    // ----------------------------------
    // 8. UPLOAD TO PRIVATE STORAGE
    // ----------------------------------

    const extension = allowedTypes[file.type];

    const storagePath =
      `${id}/${session.id}/${randomUUID()}.${extension}`;

    const { error: uploadError } =
      await supabase.storage
        .from(BUCKET)
        .upload(storagePath, bytes, {
          contentType: file.type,
          upsert: false,
        });

    if (uploadError) {
      console.error(
        "Supabase storage upload error:",
        uploadError
      );

      return NextResponse.json(
        { error: "Unable to upload image to storage." },
        { status: 500 }
      );
    }

    uploadedPath = storagePath;

    // ----------------------------------
    // 9. CREATE TEMPORARY SIGNED URL
    // ----------------------------------

    const { data: signedData, error: signedError } =
      await supabase.storage
        .from(BUCKET)
        .createSignedUrl(
          storagePath,
          SIGNED_URL_EXPIRY
        );

    if (signedError || !signedData) {
      console.error(
        "Signed URL generation error:",
        signedError
      );

      throw new Error("SIGNED_URL_FAILED");
    }

    // ----------------------------------
    // 10. SAVE MESSAGE IN DATABASE
    // ----------------------------------

    const message = await prisma.message.create({
      data: {
        conversationId: id,
        senderSessionId: session.id,
        content: storagePath,
        storagePath: storagePath,
        messageType: "IMAGE",
      },
    });

    // ----------------------------------
    // 11. RETURN UPLOADED IMAGE
    // ----------------------------------

    uploadedPath = null;

    return NextResponse.json({
      success: true,
      message: {
        id: message.id,
        senderSessionId: message.senderSessionId,
        content: null,
        storagePath: message.storagePath,
        messageType: message.messageType,
        imageUrl: signedData.signedUrl,
        createdAt: message.createdAt,
      },
    });

  } catch (error) {
    console.error("Image upload API error:", error);

    // Remove uploaded image if database saving failed.
    if (uploadedPath && supabase) {
      const { error: cleanupError } =
        await supabase.storage
          .from(BUCKET)
          .remove([uploadedPath]);

      if (cleanupError) {
        console.error(
          "Image cleanup error:",
          cleanupError
        );
      }
    }

    return NextResponse.json(
      { error: "Unable to process image upload." },
      { status: 500 }
    );
  }
}