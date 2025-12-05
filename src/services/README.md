# Services

This directory contains the core business logic services for Comic Chat Necromancer.

## CharacterGeneratorService

Generates and manages character avatars for chat participants with consistency guarantees.

### Features

- **AI Image Generation**: Uses OpenAI DALL-E 3 to generate retro comic-style avatars
- **Deterministic Descriptions**: Generates consistent visual features based on username hash
- **IndexedDB Caching**: Caches characters client-side to avoid regeneration
- **Character Consistency**: Maintains visual consistency across multiple panels
- **Character Limit**: Supports up to 20 distinct characters per conversation
- **Fallback Handling**: Gracefully falls back to placeholder avatars on errors

### Usage

```typescript
import { CharacterGeneratorService } from '@/services/CharacterGeneratorService';

const generator = new CharacterGeneratorService({
  maxCharacters: 20,
  generationTimeoutMs: 10000,
});

// Generate a character
const character = await generator.generateCharacter('user123', 'JohnDoe');

// Retrieve from cache
const cached = await generator.getCharacter('user123');

// Generate characters for entire conversation
const participants = new Map([
  ['user1', 'Alice'],
  ['user2', 'Bob'],
]);
const characters = await generator.generateCharactersForConversation(participants);
```

### Requirements Implemented

- **5.1**: Character generation within 10 seconds with retro comic style
- **5.2**: Character consistency through caching and visual descriptions
- **5.3**: Support for up to 20 distinct characters per conversation
- **5.4**: Retro comic art style consistent with 1996 Comic Chat aesthetics

## ChatParserService

Parses chat exports from Slack, Discord, and GitHub into a unified format.

### Features

- **Multi-Platform Support**: Slack, Discord, GitHub PR discussions
- **Schema Validation**: Zod-based validation for data integrity
- **Thread Preservation**: Maintains conversation hierarchy
- **Error Handling**: Detailed validation error messages

## NarrativeConverterService

Transforms raw chat messages into comic-appropriate dialogue using LLM.

### Features

- **LLM Integration**: Uses OpenAI GPT-4 for dialogue conversion
- **Word Limit Enforcement**: Limits dialogue to 50 words per panel
- **Message Combination**: Combines consecutive messages from same user
- **Emotion Detection**: Detects emotional tone for character expressions
- **Technical Term Preservation**: Maintains code references and technical terms
- **Rate Limiting**: 3-second rate limit between batches
- **Batch Processing**: Processes messages in configurable batches

### Usage

```typescript
import { NarrativeConverterService } from '@/services/NarrativeConverterService';

const converter = new NarrativeConverterService({
  maxWordsPerPanel: 50,
  batchSize: 10,
  rateLimitMs: 3000,
});

const dialogues = await converter.convertToDialogue({
  messages: parsedMessages,
  context: 'Team standup discussion',
});
```

## Error Handling

All services implement custom error classes for specific error scenarios:

- `CharacterGeneratorError`: Base error for character generation
- `ImageGenerationError`: Image generation failures
- `CacheError`: IndexedDB cache operations
- `CharacterLimitError`: Character limit exceeded
- `NarrativeConverterError`: Base error for narrative conversion
- `LLMError`: LLM API failures
- `ParseError`: Response parsing failures

## Configuration

Services are configured through environment variables:

```bash
OPENAI_API_KEY=your_openai_api_key_here
```

Without the API key, services will use fallback mechanisms (placeholder avatars, etc.).
