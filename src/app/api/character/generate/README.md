# Character Generation API

## Endpoints

### POST /api/character/generate

Generate a new character or retrieve from cache.

### GET /api/character/generate?userId={userId}

Retrieve a cached character by userId.

## Description

Generates and caches retro-styled character avatars using OpenAI's DALL-E 3 API with IndexedDB caching. The endpoint creates consistent character representations in the style of Microsoft's 1996 Comic Chat aesthetic.

## Features

- **Character Caching**: Uses IndexedDB to cache characters client-side
- **Consistency Guarantees**: Same userId always returns same character
- **Character Limit**: Supports up to 20 distinct characters per conversation
- **10-second timeout**: Prevents long-running requests
- **Fallback avatar**: Returns a placeholder SVG if generation fails or times out
- **Deterministic descriptions**: Generates consistent visual descriptions based on username hash
- **Retro styling**: Prompts optimized for 1990s comic book aesthetic

## POST Request Body

```json
{
  "userId": "string (required)",
  "username": "string (required)",
  "visualDescription": "string (optional)",
  "forceRegenerate": "boolean (optional)"
}
```

### Parameters

- `userId`: Unique identifier for the user
- `username`: Display name used to generate character features
- `visualDescription`: Optional description to maintain consistency across generations
- `forceRegenerate`: Force regeneration even if character exists in cache

## Response

```json
{
  "success": true,
  "character": {
    "userId": "string",
    "username": "string",
    "avatarUrl": "string",
    "visualDescription": "string",
    "stylePrompt": "string"
  }
}
```

### Response Fields

- `success`: Boolean indicating if the request was processed
- `character.userId`: User identifier
- `character.username`: User display name
- `character.avatarUrl`: URL to the generated image or base64 data URL for fallback
- `character.visualDescription`: Description of character features for consistency
- `character.stylePrompt`: Style prompt used for generation consistency

## Character Consistency

The service ensures character consistency through:

1. **Deterministic Visual Descriptions**: Same username always generates same features (face shape, hair style/color, accessories)
2. **IndexedDB Caching**: Characters are cached client-side for instant retrieval
3. **Visual Description Storage**: Descriptions are stored and reused in generation prompts
4. **Style Prompts**: Consistent style prompts maintain visual coherence across panels

## Error Handling

### POST Endpoint
- Returns 400 for missing required fields (userId, username)
- Returns 500 for generation failures
- Automatically falls back to placeholder avatars on errors

### GET Endpoint
- Returns 400 for missing userId parameter
- Returns 404 if character not found in cache
- Returns 500 for retrieval errors

## Environment Variables

```bash
OPENAI_API_KEY=your_openai_api_key_here
```

## Example Usage

### Generate Character

```typescript
const response = await fetch('/api/character/generate', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    userId: 'user123',
    username: 'JohnDoe',
    visualDescription: 'round face, brown short hair, wearing glasses'
  }),
});

const data = await response.json();
console.log(data.character.avatarUrl); // URL to character avatar
```

### Retrieve Cached Character

```typescript
const response = await fetch('/api/character/generate?userId=user123');
const data = await response.json();

if (data.success) {
  console.log(data.character.avatarUrl); // Cached character avatar
}
```

## Character Style

Generated characters follow these guidelines:
- Simple line art with bold black outlines
- Flat colors with limited palette (primary colors)
- Head and shoulders portrait view
- 1990s Microsoft Comic Chat aesthetic
- Retro digital art style
- Solid color or simple pattern backgrounds
- No text or labels in images

## Fallback Avatar

When generation fails, a simple SVG placeholder is returned featuring:
- Gray background (#C0C0C0 - Windows 95 gray)
- Simple geometric shapes representing a person
- Base64-encoded data URL for immediate use

## Implementation Details

The API uses the `CharacterGeneratorService` which:
- Manages character generation and caching
- Enforces the 20-character limit per conversation
- Provides deterministic visual descriptions based on username hashing
- Handles IndexedDB operations for client-side caching
- Implements retry logic and fallback mechanisms
