import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedSession } from "@/lib/auth";

type Context = {
  params: Promise<{ id: string }>;
};

const BUCKET = "chat-images";
const SIGNED_URL_EXPIRY = 60 * 60;

// ======================================
// GET: RETRIEVE MESSAGES WITH IMAGE URLS
// ======================================

export async function GET(
  request: NextRequest,
  context: Context
) {
  try {
    // 1. Authenticate user
    const session = await getAuthenticatedSession();

    if (!session) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const { id } = await context.params;

    // 2. Verify conversation participation
    const conversation = await prisma.conversation.findFirst({
      where: {
        id,
        OR: [
          { participantAId: session.id },
          { participantBId: session.id },
        ],
      },
    });

    if (!conversation) {
      return NextResponse.json(
        { error: "Conversation not found." },
        { status: 404 }
      );
    }

    // 3. Retrieve messages
    const messages = await prisma.message.findMany({
      where: {
        conversationId: id,
      },
      orderBy: {
        createdAt: "asc",
      },
      take: 100,
    });

    // 4. Find image messages
    const imageMessages = messages.filter(
      (message) => message.messageType === "IMAGE"
    );

    let messagesWithImages = messages;

    // 5. Generate signed URLs for private images
    if (imageMessages.length > 0) {
      const supabaseUrl = process.env.SUPABASE_URL;
      const serviceRoleKey =
        process.env.SUPABASE_SERVICE_ROLE_KEY;

      if (!supabaseUrl || !serviceRoleKey) {
        console.error(
          "Missing Supabase Storage configuration."
        );

        return NextResponse.json(
          { error: "Image storage configuration is missing." },
          { status: 500 }
        );
      }

      const supabase = createClient(
        supabaseUrl,
        serviceRoleKey
      );

      messagesWithImages = await Promise.all(
        messages.map(async (message) => {
          if (message.messageType !== "IMAGE") {
            return message;
          }

          // Support both the new storagePath field
          // and older messages that stored the path in content.
          const storagePath =
            message.storagePath || message.content;

          if (!storagePath) {
            return {
              ...message,
              imageUrl: null,
            };
          }

          const { data, error } =
            await supabase.storage
              .from(BUCKET)
              .createSignedUrl(
                storagePath,
                SIGNED_URL_EXPIRY
              );

          if (error || !data) {
            console.error(
              "Image signed URL error:",
              message.id,
              error
            );

            return {
              ...message,
              imageUrl: null,
            };
          }

          return {
            ...message,
            imageUrl: data.signedUrl,
          };
        })
      );
    }

    // 6. Return messages with signed image URLs
    return NextResponse.json(
      {
        success: true,
        messages: messagesWithImages,
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );

  } catch (error) {
    console.error("Messages GET error:", error);

    return NextResponse.json(
      { error: "Unable to retrieve messages." },
      { status: 500 }
    );
  }
}

// ======================================
// POST: SEND TEXT MESSAGE
// ======================================

export async function POST(
  request: NextRequest,
  context: Context
) {
  try {
    // 1. Authenticate user
    const session = await getAuthenticatedSession();

    if (!session) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const { id } = await context.params;

    const body = await request.json();

    const content =
      typeof body.content === "string"
        ? body.content.trim()
        : "";

    if (!content || content.length > 2000) {
      return NextResponse.json(
        {
          error:
            "Message must be between 1 and 2000 characters.",
        },
        { status: 400 }
      );
    }

    // 2. Verify conversation and send message
    const message = await prisma.$transaction(async (tx) => {
      const conversation = await tx.conversation.findFirst({
        where: {
          id,
          status: "ACTIVE",
          OR: [
            { participantAId: session.id },
            { participantBId: session.id },
          ],
        },
      });

      if (!conversation) {
        throw new Error("CONVERSATION_UNAVAILABLE");
      }

      const otherId =
        conversation.participantAId === session.id
          ? conversation.participantBId
          : conversation.participantAId;

      // 3. Check blocking
      const block = await tx.block.findFirst({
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
        throw new Error("BLOCKED");
      }

      // 4. Create text message
      return tx.message.create({
        data: {
          conversationId: id,
          senderSessionId: session.id,
          content,
          messageType: "TEXT",
        },
      });
    });

    return NextResponse.json({
      success: true,
      message,
    });

  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "CONVERSATION_UNAVAILABLE") {
        return NextResponse.json(
          { error: "This conversation has ended." },
          { status: 404 }
        );
      }

      if (error.message === "BLOCKED") {
        return NextResponse.json(
          { error: "Messaging is unavailable." },
          { status: 403 }
        );
      }
    }

    console.error("Messages POST error:", error);

    return NextResponse.json(
      { error: "Unable to send message." },
      { status: 500 }
    );
  }
}