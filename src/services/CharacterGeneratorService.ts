import OpenAI from 'openai';
import type { CharacterProfile } from '@/types';
import { 
  cacheCharacter as cacheCharacterToDB, 
  getCharacterFromCache,
  getCharacterCount as getCachedCharacterCount 
} from '@/lib/characterCache';

// ============================================================================
// Types and Interfaces
// ============================================================================

export interface GenerateCharacterOptions {
  visualDescription?: string;
  forceRegenerate?: boolean;
}

export interface CharacterGeneratorConfig {
  maxCharacters?: number;
  generationTimeoutMs?: number;
}

// ============================================================================
// Error Classes
// ============================================================================

export class CharacterGeneratorError extends Error {
  constructor(
    message: string,
    public code: string,
    public details?: unknown
  ) {
    super(message);
    this.name = 'CharacterGeneratorError';
  }
}

export class ImageGenerationError extends CharacterGeneratorError {
  constructor(message: string, details?: unknown) {
    super(message, 'IMAGE_GENERATION_ERROR', details);
  }
}

export class CacheError extends CharacterGeneratorError {
  constructor(message: string, details?: unknown) {
    super(message, 'CACHE_ERROR', details);
  }
}

export class CharacterLimitError extends CharacterGeneratorError {
  constructor(message: string, details?: unknown) {
    super(message, 'CHARACTER_LIMIT_ERROR', details);
  }
}

// ============================================================================
// Constants
// ============================================================================

const FALLBACK_AVATAR = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgZmlsbD0iI0MwQzBDMCIvPjxjaXJjbGUgY3g9IjEwMCIgY3k9IjgwIiByPSI0MCIgZmlsbD0iIzgwODA4MCIvPjxwYXRoIGQ9Ik01MCAxNjAgUSAxMDAgMTIwIDEwMCAxMjAgUSAxMDAgMTIwIDE1MCAxNjAgWiIgZmlsbD0iIzgwODA4MCIvPjwvc3ZnPg==';

const DEFAULT_MAX_CHARACTERS = 20;
const DEFAULT_GENERATION_TIMEOUT_MS = 10000; // 10 seconds

// ============================================================================
// Character Generator Service
// ============================================================================

export class CharacterGeneratorService {
  private openaiClient: OpenAI | null = null;
  private readonly maxCharacters: number;
  private readonly generationTimeoutMs: number;
  private characterCount: number = 0;

  constructor(config: CharacterGeneratorConfig = {}) {
    this.maxCharacters = config.maxCharacters || DEFAULT_MAX_CHARACTERS;
    this.generationTimeoutMs = config.generationTimeoutMs || DEFAULT_GENERATION_TIMEOUT_MS;
  }

  /**
   * Lazy-initialize OpenAI client
   */
  private getOpenAIClient(): OpenAI | null {
    if (!this.openaiClient) {
      const apiKey = process.env.OPENAI_API_KEY;
      if (!apiKey) {
        console.warn('OpenAI API key not configured, will use fallback avatars');
        return null;
      }
      this.openaiClient = new OpenAI({ apiKey });
    }
    return this.openaiClient;
  }

  /**
   * Generate a deterministic hash from a string
   */
  private hashString(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash);
  }

  /**
   * Generate a deterministic visual description based on username
   * This ensures consistency across generations
   */
  private generateVisualDescription(username: string): string {
    const hash = this.hashString(username);
    
    const hairStyles = ['short', 'long', 'curly', 'spiky', 'wavy', 'straight'];
    const hairColors = ['brown', 'black', 'blonde', 'red', 'gray', 'white'];
    const faceShapes = ['round', 'oval', 'square', 'angular', 'heart-shaped'];
    const accessories = ['glasses', 'hat', 'headband', 'earrings', 'none'];
    const features = ['friendly smile', 'serious expression', 'curious look', 'confident gaze'];
    
    const hairStyle = hairStyles[hash % hairStyles.length];
    const hairColor = hairColors[(hash * 2) % hairColors.length];
    const faceShape = faceShapes[(hash * 3) % faceShapes.length];
    const accessory = accessories[(hash * 5) % accessories.length];
    const feature = features[(hash * 7) % features.length];
    
    let description = `${faceShape} face, ${hairColor} ${hairStyle} hair, ${feature}`;
    if (accessory !== 'none') {
      description += `, wearing ${accessory}`;
    }
    
    return description;
  }

  /**
   * Build character generation prompt in retro comic style
   */
  private buildCharacterPrompt(username: string, visualDescription?: string): string {
    const description = visualDescription || this.generateVisualDescription(username);
    
    return `Generate a character avatar in 1990s comic book style:
- Simple line art with bold black outlines
- Flat colors, limited palette (primary colors: red, blue, yellow, green)
- Head and shoulders portrait view
- Style: Microsoft Comic Chat 1996 aesthetic, retro digital art
- Character name: ${username}
- Consistent features: ${description}
- Background: solid color or simple pattern
- No text or labels in the image`;
  }

  /**
   * Build style prompt for character consistency
   */
  private buildStylePrompt(_username: string, visualDescription: string): string {
    return `1990s comic book character, ${visualDescription}, Microsoft Comic Chat style, retro digital art`;
  }

  /**
   * Generate character avatar using AI image generation
   * Returns fallback avatar on failure
   */
  private async generateAvatar(username: string, visualDescription: string): Promise<string> {
    const openai = this.getOpenAIClient();
    
    // Use fallback if no API key
    if (!openai) {
      console.warn(`Using fallback avatar for ${username} (no API key)`);
      return FALLBACK_AVATAR;
    }

    try {
      // Create timeout promise
      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error('Image generation timeout')), this.generationTimeoutMs);
      });

      // Create generation promise
      const generationPromise = openai.images.generate({
        model: 'dall-e-3',
        prompt: this.buildCharacterPrompt(username, visualDescription),
        n: 1,
        size: '1024x1024',
        quality: 'standard',
        style: 'vivid',
      });

      // Race between generation and timeout
      const response = await Promise.race([generationPromise, timeoutPromise]);

      if (!response.data || response.data.length === 0) {
        throw new ImageGenerationError('No image generated');
      }

      const avatarUrl = response.data[0].url;
      if (!avatarUrl) {
        throw new ImageGenerationError('No URL in generated image');
      }

      return avatarUrl;

    } catch (error) {
      console.error(`Character generation failed for ${username}:`, error);
      
      // Return fallback avatar on any error
      return FALLBACK_AVATAR;
    }
  }

  /**
   * Generate a new character profile with consistency guarantees
   * Implements Requirements 5.1, 5.2, 5.3, 5.4
   * 
   * Character consistency is maintained through:
   * 1. Deterministic visual descriptions based on username hash
   * 2. Storing visual descriptions with each character profile
   * 3. Using stored descriptions in subsequent generation prompts
   * 4. IndexedDB caching to avoid regenerating same characters
   */
  async generateCharacter(
    userId: string,
    username: string,
    options: GenerateCharacterOptions = {}
  ): Promise<CharacterProfile> {
    // Check cache first (unless force regenerate)
    // This ensures consistency - same userId always returns same character
    if (!options.forceRegenerate) {
      const cached = await this.getCharacter(userId);
      if (cached) {
        console.log(`Using cached character for ${username} (${userId})`);
        return cached;
      }
    }

    // Check character limit (up to 20 distinct characters per conversation)
    const cachedCount = await this.getCachedCount();
    if (cachedCount >= this.maxCharacters && !options.forceRegenerate) {
      throw new CharacterLimitError(
        `Character limit reached (${this.maxCharacters} characters maximum)`,
        { userId, username, currentCount: cachedCount }
      );
    }

    // Generate or use provided visual description
    // Visual descriptions are deterministic based on username hash
    // This ensures the same username always gets the same visual features
    const visualDescription = options.visualDescription || this.generateVisualDescription(username);

    console.log(`Generating new character for ${username} with description: ${visualDescription}`);

    // Generate avatar image using the visual description
    // The description is included in the prompt to maintain consistency
    const avatarUrl = await this.generateAvatar(username, visualDescription);

    // Build style prompt that includes visual description
    // This can be used for subsequent generations to maintain consistency
    const stylePrompt = this.buildStylePrompt(username, visualDescription);

    // Create character profile with all consistency data
    const profile: CharacterProfile = {
      userId,
      username,
      avatarUrl,
      visualDescription, // Stored for consistency in future generations
      stylePrompt,       // Stored for consistency in future generations
    };

    // Cache the character for future retrieval
    // This ensures the same character is used throughout the conversation
    await this.cacheCharacter(profile);

    // Increment character count
    this.characterCount++;

    console.log(`Character generated and cached for ${username} (total: ${this.characterCount})`);

    return profile;
  }

  /**
   * Retrieve character from cache
   * Implements Requirements 5.1, 5.2
   */
  async getCharacter(userId: string): Promise<CharacterProfile | null> {
    try {
      return await getCharacterFromCache(userId);
    } catch (error) {
      console.error(`Failed to retrieve character ${userId} from cache:`, error);
      return null;
    }
  }

  /**
   * Cache character profile in IndexedDB
   * Implements Requirements 5.2
   */
  private async cacheCharacter(profile: CharacterProfile): Promise<void> {
    try {
      await cacheCharacterToDB(profile);
    } catch (error) {
      // Log but don't throw - caching failure shouldn't break character generation
      console.error(`Failed to cache character ${profile.userId}:`, error);
    }
  }

  /**
   * Get actual cached character count from IndexedDB
   * Useful for enforcing character limits
   */
  async getCachedCount(): Promise<number> {
    try {
      return await getCachedCharacterCount();
    } catch (error) {
      console.error('Failed to get cached character count:', error);
      return 0;
    }
  }

  /**
   * Get current character count
   */
  getCharacterCount(): number {
    return this.characterCount;
  }

  /**
   * Reset character count (useful for testing)
   */
  resetCharacterCount(): void {
    this.characterCount = 0;
  }

  /**
   * Generate characters for multiple participants in a conversation
   * Ensures character consistency across the entire conversation
   * Implements Requirements 5.2, 5.3
   * 
   * @param participants - Map of userId to username
   * @returns Map of userId to CharacterProfile
   */
  async generateCharactersForConversation(
    participants: Map<string, string>
  ): Promise<Map<string, CharacterProfile>> {
    const characters = new Map<string, CharacterProfile>();

    // Check if we'll exceed character limit
    const participantCount = participants.size;
    if (participantCount > this.maxCharacters) {
      throw new CharacterLimitError(
        `Conversation has ${participantCount} participants, exceeds limit of ${this.maxCharacters}`,
        { participantCount, maxCharacters: this.maxCharacters }
      );
    }

    // Generate characters for each participant
    for (const [userId, username] of participants.entries()) {
      try {
        const character = await this.generateCharacter(userId, username);
        characters.set(userId, character);
      } catch (error) {
        console.error(`Failed to generate character for ${username} (${userId}):`, error);
        
        // Create fallback character profile
        const fallbackProfile: CharacterProfile = {
          userId,
          username,
          avatarUrl: FALLBACK_AVATAR,
          visualDescription: this.generateVisualDescription(username),
          stylePrompt: this.buildStylePrompt(username, this.generateVisualDescription(username)),
        };
        
        characters.set(userId, fallbackProfile);
      }
    }

    return characters;
  }

  /**
   * Regenerate a character with updated visual description
   * Useful for maintaining consistency when character appearance needs adjustment
   * Implements Requirements 5.2, 5.3
   */
  async regenerateCharacter(
    userId: string,
    username: string,
    visualDescription: string
  ): Promise<CharacterProfile> {
    return this.generateCharacter(userId, username, {
      visualDescription,
      forceRegenerate: true,
    });
  }
}
