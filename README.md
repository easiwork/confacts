# Confacts Journal

An Electron-based journaling app that automatically links entities (people, places, organizations, media) across all your journal entries using NLP and fuzzy matching.

## Features

- **Markdown Editor**: Split-pane editor with live preview
- **Entity Extraction**: Automatically detects people, places, organizations, and media using NLP
- **Entity Linking**: Click on any detected entity to see all previous mentions
- **Fuzzy Matching**: Smart linking of similar entities (e.g., "Nate" ≈ "Nathaniel")
- **Alias Management**: Merge different names for the same entity
- **Local Storage**: All data stored locally using SQLite
- **Theme Support**: Light and dark themes
- **Persistent Settings**: Window size, theme, and sidebar width are remembered

## Installation

1. Clone this repository
2. Install dependencies:
   ```bash
   npm install
   ```

## Development

To run the app in development mode:

```bash
npm run dev
```

This will start both the Vite development server and Electron.

## Building

To build the app for production:

```bash
npm run build:electron
```

## Usage

### Writing Entries

1. Select a date using the date picker in the header
2. Optionally add a title for your entry
3. Write your journal entry in markdown format
4. The app automatically detects entities as you type
5. Click "Save" or use Ctrl+S to save your entry

### Entity Linking

- **Detected entities** appear as clickable links in the preview pane
- **Click any entity link** to open the sidebar and see all previous mentions
- **View context** around each mention to understand the reference
- **Manage aliases** by clicking "Manage Aliases" in the entity sidebar

### Sidebar Features

- **Entity Overview**: Browse all detected entities across your journal
- **Search**: Find specific entities using the search box
- **Mention History**: See every time an entity was mentioned with context
- **Alias Management**: Add alternative names for entities
- **Entity Merging**: Combine similar entities (e.g., "John Smith" and "John")

### File Structure

Your journal entries are saved in two places:

- **Database**: `/data/entities.db` - stores entities and relationships
- **Files**: `/data/entries/YYYY-MM-DD.md` - individual markdown files

## Technical Details

### Architecture

- **Frontend**: React + Vite
- **Backend**: Electron main process
- **Database**: SQLite with better-sqlite3
- **NLP**: Compromise.js for entity extraction
- **Fuzzy Matching**: Fuse.js for entity similarity
- **Settings**: electron-store for persistence

### Entity Types

The app detects and links:

- **People**: Names of individuals
- **Places**: Cities, countries, locations
- **Organizations**: Companies, institutions, groups
- **Media**: Books, movies, songs (detected from quotes or italics)
- **Other**: Additional proper nouns

### Database Schema

- `entries`: Journal entries with date, title, content
- `entities`: Detected entities with type and canonical name
- `entity_aliases`: Alternative names for entities
- `entry_entities`: Many-to-many relationship between entries and entities

## Customization

### Themes

The app supports light and dark themes. Toggle using the theme button in the header.

### Settings

Settings are automatically saved and include:

- Window size and position
- Theme preference
- Sidebar width

## Troubleshooting

### Common Issues

1. **Entities not detected**: Make sure you're using proper nouns (capitalized names)
2. **Links not working**: Ensure the entity was properly saved to the database
3. **Performance issues**: Large journals may take time to process entities

### Data Recovery

Your journal entries are saved as individual markdown files in `/data/entries/`, so your content is always safe even if the database is corrupted.

## Contributing

This is a personal project, but feel free to fork and modify for your own use.

## License

MIT License - feel free to use and modify as needed.
