# Confacts Journal

An Electron-based journaling app that automatically links entities (people, places, organizations) across journal entries using NLP and fuzzy matching.

## Features

- **Markdown Editor**: Write journal entries in Markdown with live preview
- **Entity Linking**: Automatically detect and link people, places, and organizations
- **Fuzzy Matching**: Smart entity matching using Fuse.js for similar names
- **Entity Management**: Merge aliases and disambiguate entities with same names
- **Local Storage**: All data stored locally using SQLite
- **Theme Support**: Light and dark themes with persistent settings
- **Split View**: Edit and preview simultaneously

## Tech Stack

- **Frontend**: Electron + Vite + React
- **Database**: SQLite with better-sqlite3
- **NLP**: Compromise.js for entity extraction
- **Fuzzy Matching**: Fuse.js for entity similarity
- **Storage**: electron-store for settings persistence

## Installation

1. **Clone and install dependencies**:

   ```bash
   npm install
   ```

2. **Rebuild better-sqlite3 for Electron**:

   ```bash
   npm run postinstall
   ```

   If you encounter issues with better-sqlite3, you may need to rebuild it manually:

   ```bash
   npm rebuild better-sqlite3 --build-from-source
   ```

3. **Start development server**:
   ```bash
   npm run dev
   ```

## Project Structure

```
confacts/
├── main/                 # Electron main process
│   ├── main.js          # Main process entry point
│   ├── preload.js       # Preload script for secure IPC
│   └── db.js            # SQLite database operations
├── renderer/            # React frontend
│   ├── App.jsx          # Main app component
│   ├── Editor.jsx       # Markdown editor component
│   ├── Sidebar.jsx      # Entity sidebar component
│   ├── EntityLinker.js  # Entity linking utilities
│   ├── main.jsx         # React entry point
│   └── styles.css       # Global styles
├── data/                # Local data storage
│   ├── entries/         # Markdown journal entries
│   └── entities.db      # SQLite database
└── dist/                # Built application
```

## Usage

1. **Write Journal Entries**: Use the markdown editor to write your daily entries
2. **Entity Detection**: The app automatically detects people, places, and organizations
3. **Entity Linking**: Click on detected entities to see all previous mentions
4. **Entity Management**: Merge similar entities and manage aliases in the sidebar
5. **Navigation**: Use date navigation to browse previous entries

## Database Schema

### Entities Table

```sql
CREATE TABLE entities (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entry_id TEXT NOT NULL,
  entity TEXT NOT NULL,
  alias TEXT NOT NULL,
  context TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

### Entity Aliases Table

```sql
CREATE TABLE entity_aliases (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  canonical_entity TEXT NOT NULL,
  alias TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(canonical_entity, alias)
);
```

## Building for Production

```bash
npm run build:electron
```

## Troubleshooting

### better-sqlite3 Issues

If you encounter issues with better-sqlite3 not working with Electron:

1. **Rebuild for Electron**:

   ```bash
   npm rebuild better-sqlite3 --build-from-source
   ```

2. **Check Electron version compatibility**:

   ```bash
   npm list electron
   npm list better-sqlite3
   ```

3. **Alternative**: If issues persist, you can use `sqlite3` instead of `better-sqlite3`:
   ```bash
   npm uninstall better-sqlite3
   npm install sqlite3
   ```

### Development Issues

- **Port conflicts**: If port 5173 is in use, modify `vite.config.js`
- **Entity detection**: Ensure compromise.js is properly loaded in the main process
- **File permissions**: Ensure the app has write permissions to the `data/` directory

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

MIT License - see LICENSE file for details.
