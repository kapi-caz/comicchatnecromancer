import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { CharacterGeneratorService } from '@/services/CharacterGeneratorService';

interface GenerateCharacterRequest {
  userId: string;
  username: string;
  visualDescription?: string;
  forceRegenerate?: boolean;
}

interface GenerateCharacterResponse {
  success: boolean;
  character?: {
    userId: string;
    username: string;
    avatarUrl: string;
    visualDescription: string;
    stylePrompt: string;
  };
  error?: string;
}

// Create a singleton instance of the character generator
const characterGenerator = new CharacterGeneratorService({
  maxCharacters: 20,
  generationTimeoutMs: 10000,
});

export async function POST(request: NextRequest): Promise<NextResponse<GenerateCharacterResponse>> {
  try {
    const body: GenerateCharacterRequest = await request.json();
    const { userId, username, visualDescription, forceRegenerate } = body;

    if (!userId || !username) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields: userId and username' },
        { status: 400 }
      );
    }

    // Generate character using the service
    const character = await characterGenerator.generateCharacter(
      userId,
      username,
      { visualDescription, forceRegenerate }
    );

    return NextResponse.json({
      success: true,
      character: {
        userId: character.userId,
        username: character.username,
        avatarUrl: character.avatarUrl,
        visualDescription: character.visualDescription,
        stylePrompt: character.stylePrompt,
      },
    });

  } catch (error) {
    console.error('Character generation error:', error);

    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      },
      { status: 500 }
    );
  }
}

/**
 * GET endpoint to retrieve a cached character
 */
export async function GET(request: NextRequest): Promise<NextResponse<GenerateCharacterResponse>> {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    if (!userId) {
      return NextResponse.json(
        { success: false, error: 'Missing required parameter: userId' },
        { status: 400 }
      );
    }

    // Try to get character from cache
    const character = await characterGenerator.getCharacter(userId);

    if (!character) {
      return NextResponse.json(
        { success: false, error: 'Character not found in cache' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      character: {
        userId: character.userId,
        username: character.username,
        avatarUrl: character.avatarUrl,
        visualDescription: character.visualDescription,
        stylePrompt: character.stylePrompt,
      },
    });

  } catch (error) {
    console.error('Character retrieval error:', error);

    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      },
      { status: 500 }
    );
  }
}
