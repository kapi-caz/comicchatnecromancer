# Design Document

## Overview

Comic Chat Necromancer is a Next.js web application that transforms modern chat conversations into retro-styled comic strips. The system uses a pipeline architecture where chat data flows through parsing, narrative conversion, character generation, and comic rendering stages. The application emphasizes real-time progressive rendering and maintains a nostalgic 1996 aesthetic while leveraging modern AI capabilities.

## Architecture

### High-Level Architecture

```mermaid
graph TB
    subgraph Client["Client Layer (Next.js)"]
        UI[Retro UI Components]
        State[State Management]
        Upload[File Upload Handler]
    end
    
    subgraph API["API Layer (Next.js API Routes)"]
        Parser[Chat Parser Service]
        Narrative[Narrative Converter]
        CharGen[Character Generator]
        Renderer[Comic Renderer]
    end
    
    subgraph External["External Services"]
        LLM[LLM API - OpenAI/Anthropic]
        ImageGen[Image Generation API - Stable Diffusion/DALL-E]
    end
    
    subgraph Storage["Client Storage"]
        Cache[IndexedDB Cache]
    end
    
    Upload --> Parser
    Parser --> Narrative
    Narrative --> CharGen
    CharGen --> Renderer
    Renderer --> UI
    
    Narrative -.-> LLM
    CharGen -.-> ImageGen
    
    CharGen --> Cache
    Renderer --> Cache
    
    UI --> State
    State --> UI
```

### Technology Stack

- **Frontend Framework**: Next.js 15+ (App Router)
- **UI Styling**: CSS Modules with retro Windows 95 theme
- **State Management**: React Context + useReducer for comic generation state
- **LLM Integration**: OpenAI GPT-4 or Anthropic Claude API
- **Image Generation**: Stable Diffusion API or DALL-E 3
- **Client Storage**: IndexedDB for character avatar caching
- **Export**: html2canvas + jsPDF for image/PDF generation

## Components and Interfaces

### 1. Chat Parser Service

**Responsibility**: Parse JSON exports from different chat platforms into a unified format

**Interface**:
```typescript
interface ParsedMessage {
  id: string;
  userId: string;
  username: string;
  content: string;
  timestamp: Date;
  threadId?: string;
  parentId?: string;
  isDeleted: boolean;
  reactions?: Reaction[];
  codeBlocks?: CodeBlock[];
}

interface ParsedConversation {
  messages: ParsedMessage[];
  participants: Map<string, Participant>;
  platform: 'slack' | 'discord' | 'github';
}

class ChatParserService {
  parseSlack(jsonData: unknown): ParsedConversation;
  parseDiscord(jsonData: unknown): ParsedConversation;
  parseGitHub(jsonData: unknown): ParsedConversation;
  validateFormat(jsonData: unknown, platform: string): boolean;
}
```

**Implementation Details**:
- Separate parser methods for each platform
- JSON schema validation using Zod
- Error handling with detailed validation messages
- Thread hierarchy reconstruction for nested conversations
- Maximum file size validation (10MB limit)

### 2. Narrative Converter

**Responsibility**: Transform raw chat messages into comic-appropriate dialogue using LLM

**Interface**:
```typescript
interface NarrativeRequest {
  messages: ParsedMessage[];
  context?: string;
}

interface ComicDialogue {
  messageId: string;
  dialogue: string;
  narrativeBox?: string;
  emotion: 'neutral' | 'happy' | 'angry' | 'surprised' | 'sad';
  shouldCombineWithNext: boolean;
}

class NarrativeConverter {
  async convertToDialogue(request: NarrativeRequest): Promise<ComicDialogue[]>;
  private buildPrompt(messages: ParsedMessage[]): string;
  private parseResponse(llmResponse: string): ComicDialogue[];
}
```

**Implementation Details**:
- LLM prompt engineering to maintain comic dialogue style
- 50-word limit enforcement per panel
- Message combination logic for consecutive messages from same user
- Emotion detection for character expression guidance
- Batch processing with rate limiting (3 seconds per message)
- Preserve technical terms and code references with context

**LLM Prompt Strategy**:
```
You are converting chat messages into comic book dialogue. 
Rules:
- Keep dialogue under 50 words per panel
- Maintain the speaker's intent and meaning
- Use comic-appropriate language (speech bubbles, not prose)
- Identify emotional tone: neutral, happy, angry, surprised, sad
- Preserve technical terms but make them readable
- Combine consecutive messages from same person when under 50 words total
```

### 3. Character Generator

**Responsibility**: Generate and maintain consistent character avatars using AI image generation

**Interface**:
```typescript
interface CharacterProfile {
  userId: string;
  username: string;
  avatarUrl: string;
  visualDescription: string;
  stylePrompt: string;
}

interface CharacterCache {
  [userId: string]: CharacterProfile;
}

class CharacterGenerator {
  async generateCharacter(userId: string, username: string): Promise<CharacterProfile>;
  async getCharacter(userId: string): Promise<CharacterProfile | null>;
  private buildCharacterPrompt(username: string): string;
  private cacheCharacter(profile: CharacterProfile): Promise<void>;
}
```

**Implementation Details**:
- Deterministic character generation based on username hash
- IndexedDB caching to avoid regenerating same characters
- Retro comic art style prompt: "1990s comic book character, simple line art, flat colors, Windows 95 era digital art style"
- Character consistency through detailed visual descriptions stored with each avatar
- Support for up to 20 distinct characters per conversation
- 10-second generation timeout per character

**Image Generation Prompt Strategy**:
```
Generate a character avatar in 1990s comic book style:
- Simple line art with bold outlines
- Flat colors, limited palette
- Head and shoulders portrait
- Style: Microsoft Comic Chat 1996 aesthetic
- Character name: {username}
- Consistent features: {visual_description}
```

### 4. Comic Renderer

**Responsibility**: Compose comic panels from dialogue and character avatars

**Interface**:
```typescript
interface ComicPanel {
  id: string;
  character: CharacterProfile;
  dialogue: ComicDialogue;
  isGhost: boolean;
  timestamp: Date;
}

interface RenderOptions {
  ghostMode: boolean;
  panelWidth: number;
  panelHeight: number;
}

class ComicRenderer {
  async renderPanel(panel: ComicPanel, options: RenderOptions): Promise<string>;
  async renderStrip(panels: ComicPanel[], options: RenderOptions): Promise<string[]>;
  private createSpeechBubble(dialogue: string, emotion: string): SVG;
  private applyGhostEffect(panelElement: HTMLElement): void;
}
```

**Implementation Details**:
- SVG-based speech bubbles with retro styling
- Canvas-based panel composition
- Progressive rendering (2-second interval between panels)
- Ghost mode: 50% opacity with "DELETED" watermark
- Panel dimensions: 800x600px (4:3 ratio, nostalgic)
- Speech bubble tails pointing to character
- Emotion-based character expression overlays

### 5. Retro UI Components

**Component Structure**:
```
components/
├── RetroWindow/          # Windows 95-style window chrome
├── RetroButton/          # Pixel-art styled buttons
├── RetroScrollbar/       # Custom scrollbar styling
├── SplashScreen/         # 1990s-style loading screen
├── ComicStrip/           # Main comic display container
├── ControlPanel/         # Import and export controls
├── GhostModeToggle/      # Toggle for deleted messages
└── ProgressIndicator/    # Retro loading animations
```

**Styling Approach**:
- CSS custom properties for retro color palette
- Pixel fonts: MS Sans Serif, Comic Sans MS fallback
- Window chrome: 3D beveled borders, title bars
- Color scheme: Windows 95 grays (#C0C0C0, #808080)
- Dithered backgrounds for authentic 90s feel

### 6. Export Service

**Responsibility**: Generate downloadable comic strip files

**Interface**:
```typescript
interface ExportOptions {
  format: 'png' | 'pdf';
  quality: number;
  includeGhostPanels: boolean;
}

class ExportService {
  async exportToPNG(panels: ComicPanel[], options: ExportOptions): Promise<Blob>;
  async exportToPDF(panels: ComicPanel[], options: ExportOptions): Promise<Blob>;
  private stitchPanels(panels: ComicPanel[]): HTMLCanvasElement;
}
```

**Implementation Details**:
- html2canvas for DOM to canvas conversion
- jsPDF for PDF generation with page breaks
- Minimum 1200px width for quality
- Maximum 100 panels per export
- 10-second timeout for export generation

## Data Models

### Core Data Structures

```typescript
// Unified message format
interface ParsedMessage {
  id: string;
  userId: string;
  username: string;
  content: string;
  timestamp: Date;
  threadId?: string;
  parentId?: string;
  isDeleted: boolean;
  reactions?: Reaction[];
  codeBlocks?: CodeBlock[];
}

// Character representation
interface CharacterProfile {
  userId: string;
  username: string;
  avatarUrl: string;
  visualDescription: string;
  stylePrompt: string;
}

// Comic panel data
interface ComicPanel {
  id: string;
  character: CharacterProfile;
  dialogue: ComicDialogue;
  isGhost: boolean;
  timestamp: Date;
}

// Application state
interface AppState {
  conversation: ParsedConversation | null;
  panels: ComicPanel[];
  characters: Map<string, CharacterProfile>;
  generationStatus: 'idle' | 'parsing' | 'converting' | 'rendering' | 'complete';
  currentPanelIndex: number;
  ghostMode: boolean;
  error: string | null;
}
```

### State Management Flow

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Parsing: Upload File
    Parsing --> Converting: Parse Complete
    Parsing --> Error: Parse Failed
    Converting --> Rendering: Narrative Ready
    Converting --> Error: LLM Failed
    Rendering --> Rendering: Generate Next Panel
    Rendering --> Complete: All Panels Done
    Rendering --> Error: Render Failed
    Complete --> Idle: New Upload
    Error --> Idle: Reset
```

## Error Handling

### Error Categories and Responses

1. **File Upload Errors**
   - Invalid format: Display format requirements and example
   - File too large: Show size limit and suggest splitting conversation
   - Corrupted data: Highlight specific validation failures

2. **API Errors**
   - LLM timeout: Retry with exponential backoff (max 3 attempts)
   - Image generation failure: Use fallback placeholder avatar
   - Rate limiting: Queue requests and show progress indicator

3. **Rendering Errors**
   - Canvas errors: Fallback to simplified rendering
   - Memory issues: Limit panel batch size to 20 at a time

4. **Export Errors**
   - Too many panels: Suggest splitting into multiple exports
   - Generation timeout: Reduce quality setting automatically

### Error UI Patterns

- Toast notifications for non-critical errors
- Modal dialogs for critical failures requiring user action
- Inline error messages with retry buttons
- Retro-styled error icons and messaging

## Testing Strategy

### Unit Testing

**Target Coverage**: Core business logic components

- Chat parser validation for each platform format
- Narrative converter prompt building and response parsing
- Character generator caching logic
- Comic renderer panel composition

**Tools**: Jest, React Testing Library

### Integration Testing

**Target Scenarios**:

- End-to-end flow: Upload → Parse → Convert → Render → Export
- Character consistency across multiple panels
- Ghost mode toggle behavior
- Progressive rendering with state updates

**Tools**: Playwright for browser automation

### Manual Testing

**Focus Areas**:

- Visual regression testing for retro UI styling
- Cross-browser compatibility (Chrome, Firefox, Safari, Edge)
- Mobile responsive layout
- Export quality validation
- LLM output quality and appropriateness

### Performance Testing

**Metrics**:

- Parse time for 100-message conversation: < 5 seconds
- Narrative conversion: < 3 seconds per message
- Character generation: < 10 seconds per character
- Panel rendering: < 2 seconds per panel
- Export generation: < 10 seconds for 100 panels

**Tools**: Lighthouse, Chrome DevTools Performance profiler

## Implementation Phases

### Phase 1: Core Infrastructure
- Next.js project setup with App Router
- Retro UI component library
- Chat parser for Slack format
- Basic state management

### Phase 2: AI Integration
- LLM narrative converter integration
- Character generator with image API
- IndexedDB caching implementation

### Phase 3: Comic Rendering
- Panel composition engine
- Progressive rendering system
- Speech bubble generation

### Phase 4: Platform Support
- Discord parser implementation
- GitHub PR parser implementation
- Platform-specific feature handling

### Phase 5: Advanced Features
- Ghost mode implementation
- Export functionality (PNG/PDF)
- Mobile responsive design

### Phase 6: Polish
- Cross-browser testing and fixes
- Performance optimization
- Error handling refinement
- Documentation
